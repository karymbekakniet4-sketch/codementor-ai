from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from dotenv import load_dotenv
from openai import OpenAI
import os
import json
import re

load_dotenv()

groq_key = os.getenv("GROQ_API_KEY")

client = OpenAI(
    api_key=groq_key,
    base_url="https://api.groq.com/openai/v1"
)

app = FastAPI()

app.mount("/static", StaticFiles(directory="app/static"), name="static")
templates = Jinja2Templates(directory="app/templates")


def extract_json(text: str):
    """
    Модель жауаптан JSON алуға тырысады.
    """
    text = text.strip()

    # Егер толық таза JSON болса
    try:
        return json.loads(text)
    except Exception:
        pass

    # ```json ... ``` блогынан іздеу
    match = re.search(r"```json\s*(\{.*?\})\s*```", text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(1))
        except Exception:
            pass

    # Жай {...} табу
    match = re.search(r"(\{.*\})", text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(1))
        except Exception:
            pass

    return None


@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="index.html",
        context={}
    )


@app.post("/review")
async def review_code(request: Request):
    data = await request.json()

    student_name = data.get("student_name", "").strip()
    topic = data.get("topic", "").strip()
    code = data.get("code", "").strip()

    if not code:
        return JSONResponse({
            "ok": False,
            "message": "Алдымен код енгіз!"
        })

    if not groq_key:
        return JSONResponse({
            "ok": False,
            "message": "GROQ_API_KEY табылмады. .env файлын тексер."
        })

    system_prompt = """
Сен Python кодын тексеретін оқу көмекшісісің.
Жауапты ТЕК таза JSON форматында бер.
Ешқандай markdown, түсініктеме, артық мәтін қоспа.

Мына форматтан шықпа:

{
  "score": 0,
  "error_type": "",
  "error": "",
  "reason": "",
  "fixed_code": "",
  "advice": "",
  "strengths": ""
}

Ережелер:
- score: 0 мен 10 аралығы
- error_type: "Syntax Error", "Logic Error", "Style Error", "No Error" мәндерінің бірі
- error: қысқа нақты қате
- reason: неге қате екенін түсіндір
- fixed_code: дұрысталған толық код
- advice: қысқа кеңес
- strengths: кодтың жақсы жағы болса жаз, болмаса "Жақсы тұсы анықталмады" деп жаз

Егер кодта қате болмаса:
- error_type = "No Error"
- error = "Қате табылмады"
- fixed_code ретінде сол кодтың өзін қайтар
"""

    user_prompt = f"""
Студент аты: {student_name or "Көрсетілмеген"}
Тақырып: {topic or "Көрсетілмеген"}

Осы Python кодын тексер:

{code}
"""

    try:
        completion = client.chat.completions.create(
            model="openai/gpt-oss-20b",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=0.2
        )

        raw_text = completion.choices[0].message.content
        parsed = extract_json(raw_text)

        if not parsed:
            return JSONResponse({
                "ok": False,
                "message": "AI жауабын өңдеу мүмкін болмады.",
                "raw": raw_text
            })

        # Қауіпсіз default мәндер
        result = {
            "student_name": student_name,
            "topic": topic,
            "score": parsed.get("score", 0),
            "error_type": parsed.get("error_type", "Белгісіз"),
            "error": parsed.get("error", ""),
            "reason": parsed.get("reason", ""),
            "fixed_code": parsed.get("fixed_code", ""),
            "advice": parsed.get("advice", ""),
            "strengths": parsed.get("strengths", "")
        }

        return JSONResponse({
            "ok": True,
            "result": result
        })

    except Exception as e:
        return JSONResponse({
            "ok": False,
            "message": f"Groq қатесі: {str(e)}"
        }, status_code=200)