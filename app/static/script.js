document.addEventListener("DOMContentLoaded", function () {
    const studentName = document.getElementById("studentName");
    const topic = document.getElementById("topic");
    const codeInput = document.getElementById("codeInput");

    const checkBtn = document.getElementById("checkBtn");
    const clearBtn = document.getElementById("clearBtn");
    const exampleBtn = document.getElementById("exampleBtn");
    const copyBtn = document.getElementById("copyBtn");
    const clearHistoryBtn = document.getElementById("clearHistoryBtn");

    const statusBox = document.getElementById("statusBox");

    const scoreValue = document.getElementById("scoreValue");
    const errorTypeValue = document.getElementById("errorTypeValue");
    const studentValue = document.getElementById("studentValue");
    const topicValue = document.getElementById("topicValue");

    const errorBox = document.getElementById("errorBox");
    const reasonBox = document.getElementById("reasonBox");
    const fixedCodeBox = document.getElementById("fixedCodeBox");
    const adviceBox = document.getElementById("adviceBox");
    const strengthsBox = document.getElementById("strengthsBox");

    const historyList = document.getElementById("historyList");

    function showStatus(message, type = "info") {
        statusBox.textContent = message;
        statusBox.classList.remove("hidden", "info", "error");
        statusBox.classList.add(type);
    }

    function hideStatus() {
        statusBox.classList.add("hidden");
        statusBox.textContent = "";
        statusBox.classList.remove("info", "error");
    }

    function resetResults() {
        scoreValue.textContent = "—";
        errorTypeValue.textContent = "—";
        studentValue.textContent = "—";
        topicValue.textContent = "—";

        errorBox.textContent = "Әзірге нәтиже жоқ...";
        reasonBox.textContent = "Әзірге нәтиже жоқ...";
        fixedCodeBox.textContent = "Әзірге нәтиже жоқ...";
        adviceBox.textContent = "Әзірге нәтиже жоқ...";
        strengthsBox.textContent = "Әзірге нәтиже жоқ...";
    }

    function fillResults(result) {
        scoreValue.textContent = `${result.score}/10`;
        errorTypeValue.textContent = result.error_type || "—";
        studentValue.textContent = result.student_name || "Көрсетілмеген";
        topicValue.textContent = result.topic || "Көрсетілмеген";

        errorBox.textContent = result.error || "—";
        reasonBox.textContent = result.reason || "—";
        fixedCodeBox.textContent = result.fixed_code || "—";
        adviceBox.textContent = result.advice || "—";
        strengthsBox.textContent = result.strengths || "—";
    }

    function getHistory() {
        return JSON.parse(localStorage.getItem("codementor_history") || "[]");
    }

    function saveHistory(item) {
        const history = getHistory();
        history.unshift(item);

        if (history.length > 5) {
            history.pop();
        }

        localStorage.setItem("codementor_history", JSON.stringify(history));
        renderHistory();
    }

    function renderHistory() {
        const history = getHistory();

        if (!history.length) {
            historyList.innerHTML = `<p class="empty-history">Тарих әзірге жоқ...</p>`;
            return;
        }

        historyList.innerHTML = history.map(item => `
            <div class="history-item">
                <div class="history-item-top">
                    <div class="history-meta">
                        <strong>${escapeHtml(item.student_name || "Көрсетілмеген")}</strong>
                        • ${escapeHtml(item.topic || "Көрсетілмеген")}
                    </div>
                    <div class="history-score">${item.score}/10 • ${escapeHtml(item.error_type || "—")}</div>
                </div>
                <div class="history-text">${escapeHtml(item.error || "—")}</div>
            </div>
        `).join("");
    }

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text ?? "";
        return div.innerHTML;
    }

    exampleBtn.addEventListener("click", function () {
        codeInput.value = `for i in range(5)
    print(i)`;
        topic.value = "Python циклдері";
    });

    clearBtn.addEventListener("click", function () {
        studentName.value = "";
        topic.value = "";
        codeInput.value = "";
        hideStatus();
        resetResults();
    });

    copyBtn.addEventListener("click", async function () {
        const text = fixedCodeBox.textContent.trim();

        if (!text || text === "Әзірге нәтиже жоқ..." || text === "—") {
            showStatus("Көшіретін код жоқ.", "error");
            return;
        }

        try {
            await navigator.clipboard.writeText(text);
            showStatus("Дұрыс код көшірілді.", "info");
        } catch {
            showStatus("Көшіру мүмкін болмады.", "error");
        }
    });

    clearHistoryBtn.addEventListener("click", function () {
        localStorage.removeItem("codementor_history");
        renderHistory();
        showStatus("Тарих өшірілді.", "info");
    });

    checkBtn.addEventListener("click", async function () {
        const payload = {
            student_name: studentName.value.trim(),
            topic: topic.value.trim(),
            code: codeInput.value.trim()
        };

        if (!payload.code) {
            showStatus("Алдымен код енгіз!", "error");
            return;
        }

        showStatus("Код тексеріліп жатыр...", "info");

        try {
            const response = await fetch("/review", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!data.ok) {
                showStatus(data.message || "Қате шықты.", "error");

                if (data.raw) {
                    errorBox.textContent = data.raw;
                }
                return;
            }

            fillResults(data.result);
            saveHistory(data.result);
            showStatus("Тексеру аяқталды.", "info");

        } catch (error) {
            console.error(error);
            showStatus("Сервермен байланыс қатесі.", "error");
        }
    });

    resetResults();
    renderHistory();
});