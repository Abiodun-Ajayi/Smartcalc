(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const expressionEl = $("#expression");
  const resultEl = $("#result");
  const errorEl = $("#error-message");
  const historyList = $("#history-list");
  const historyCount = $("#history-count");
  const emptyState = $("#empty-state");
  const toastEl = $("#toast");

  const STORAGE_KEYS = {
    history: "smartcalc-history-v1",
    theme: "smartcalc-theme-v1",
    angle: "smartcalc-angle-v1",
  };

  let expression = "";
  let lastResult = 0;
  let memory = 0;
  let justCalculated = false;
  let angleMode = localStorage.getItem(STORAGE_KEYS.angle) || "DEG";
  let history = readStorage(STORAGE_KEYS.history, []);
  let toastTimer;

  function readStorage(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      showToast("Unable to save data in this browser.");
    }
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1900);
  }

  function formatNumber(value) {
    if (!Number.isFinite(value))
      throw new Error("Result is outside the supported range.");
    const rounded = Number.parseFloat(value.toPrecision(12));
    return new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 10,
      useGrouping: true,
    }).format(rounded);
  }

  function prettyExpression(value) {
    return value.replaceAll("*", "×").replaceAll("/", "÷").replaceAll("-", "−");
  }

  function updateDisplay() {
    expressionEl.textContent = prettyExpression(expression);
    errorEl.textContent = "";
    if (!expression.trim()) {
      resultEl.textContent = "0";
      return;
    }
    try {
      const preview = evaluate(expression);
      resultEl.textContent = formatNumber(preview);
    } catch {
      resultEl.textContent = "—";
    }
  }

  // A small recursive-descent parser evaluates only the supported math grammar.
  // It avoids eval() and does not execute arbitrary JavaScript.
  function evaluate(source) {
    const input = source
      .replaceAll("×", "*")
      .replaceAll("÷", "/")
      .replaceAll("−", "-")
      .replace(/\s+/g, "");
    let position = 0;

    const peek = () => input[position];
    const consume = (char) => {
      if (peek() === char) {
        position++;
        return true;
      }
      return false;
    };

    function parseExpression() {
      let value = parseTerm();
      while (true) {
        if (consume("+")) value += parseTerm();
        else if (consume("-")) value -= parseTerm();
        else break;
      }
      return value;
    }

    function parseTerm() {
      let value = parseUnary();
      while (true) {
        if (consume("*")) value *= parseUnary();
        else if (consume("/")) {
          const divisor = parseUnary();
          if (divisor === 0) throw new Error("Cannot divide by zero.");
          value /= divisor;
        } else break;
      }
      return value;
    }

    function parseUnary() {
      if (consume("+")) return parseUnary();
      if (consume("-")) return -parseUnary();
      return parsePower();
    }

    function parsePower() {
      let value = parsePrimary();
      if (consume("^")) value = Math.pow(value, parseUnary());
      return value;
    }

    function parsePrimary() {
      if (consume("(")) {
        const value = parseExpression();
        if (!consume(")")) throw new Error("Missing closing bracket.");
        return value;
      }

      const char = peek();
      if (/[0-9.]/.test(char || "")) {
        const start = position;
        while (/[0-9.]/.test(peek() || "")) position++;
        const raw = input.slice(start, position);
        if ((raw.match(/\./g) || []).length > 1)
          throw new Error("Invalid number.");
        return Number(raw);
      }

      if (/[a-z]/i.test(char || "")) {
        const start = position;
        while (/[a-z]/i.test(peek() || "")) position++;
        const name = input.slice(start, position).toLowerCase();
        if (name === "pi") return Math.PI;
        if (name === "e") return Math.E;

        if (!consume("(")) throw new Error(`Expected ( after ${name}.`);
        const argument = parseExpression();
        if (!consume(")")) throw new Error("Missing closing bracket.");

        const angle =
          angleMode === "DEG" ? (argument * Math.PI) / 180 : argument;
        switch (name) {
          case "sin":
            return Math.sin(angle);
          case "cos":
            return Math.cos(angle);
          case "tan":
            if (Math.abs(Math.cos(angle)) < 1e-12)
              throw new Error("Tangent is undefined at this angle.");
            return Math.tan(angle);
          case "sqrt":
            if (argument < 0)
              throw new Error("Square root requires a non-negative number.");
            return Math.sqrt(argument);
          case "log":
            if (argument <= 0)
              throw new Error("Logarithm requires a positive number.");
            return Math.log10(argument);
          case "ln":
            if (argument <= 0)
              throw new Error("Natural logarithm requires a positive number.");
            return Math.log(argument);
          default:
            throw new Error(`Unknown function: ${name}.`);
        }
      }

      throw new Error("Check the expression.");
    }

    let value = parseExpression();

    // A trailing percent applies to the preceding complete expression.
    if (consume("%")) value /= 100;
    if (position !== input.length) throw new Error("Check the expression.");
    if (!Number.isFinite(value))
      throw new Error("This calculation has no finite result.");
    return value;
  }

  function appendValue(value) {
    if (justCalculated && /[0-9.(πe]/.test(value)) expression = "";
    justCalculated = false;
    expression += value === "π" ? "pi" : value;
    updateDisplay();
  }

  function clearAll() {
    expression = "";
    justCalculated = false;
    updateDisplay();
  }

  function backspace() {
    if (justCalculated) {
      clearAll();
      return;
    }
    expression = expression.slice(0, -1);
    updateDisplay();
  }

  function clearEntry() {
    if (!expression) return;
    const updated = expression.replace(
      /(?:\d+\.?\d*|pi|e|[a-z]+\(|[()+\-*/^%])$/,
      "",
    );
    expression = updated;
    updateDisplay();
  }

  function calculate() {
    if (!expression.trim()) return;
    try {
      const value = evaluate(expression);
      lastResult = value;
      const resultText = formatNumber(value);
      addHistory(expression, resultText);
      expression = String(Number.parseFloat(value.toPrecision(12)));
      resultEl.textContent = resultText;
      expressionEl.textContent = prettyExpression(expression);
      errorEl.textContent = "";
      justCalculated = true;
    } catch (error) {
      errorEl.textContent =
        error.message || "Unable to calculate this expression.";
      resultEl.textContent = "Error";
    }
  }

  function addHistory(source, result) {
    const item = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      expression: source,
      result,
      createdAt: new Date().toISOString(),
    };
    history.unshift(item);
    history = history.slice(0, 40);
    saveStorage(STORAGE_KEYS.history, history);
    renderHistory();
  }

  function renderHistory() {
    historyList.innerHTML = "";
    historyCount.textContent = String(history.length);
    emptyState.hidden = history.length > 0;
    if (!history.length) {
      historyList.appendChild(emptyState);
      return;
    }

    history.forEach((item) => {
      const button = document.createElement("button");
      button.className = "history-item";
      button.type = "button";
      button.setAttribute(
        "aria-label",
        `Reuse ${item.expression} equals ${item.result}`,
      );

      const source = document.createElement("span");
      source.className = "history-expression";
      source.textContent = prettyExpression(item.expression);

      const result = document.createElement("span");
      result.className = "history-result";
      result.textContent = `= ${item.result}`;

      const time = document.createElement("span");
      time.className = "history-time";
      time.textContent = new Date(item.createdAt).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

      button.append(source, result, time);
      button.addEventListener("click", () => {
        expression = item.expression;
        justCalculated = false;
        updateDisplay();
        showToast("Calculation restored.");
      });
      historyList.appendChild(button);
    });
  }

  function setTheme(theme) {
    document.body.classList.toggle("light", theme === "light");
    $("#theme-icon").textContent = theme === "light" ? "☾" : "☼";
    saveStorage(STORAGE_KEYS.theme, theme);
  }

  function toggleSign() {
    if (!expression) return;
    expression = expression.startsWith("-")
      ? expression.slice(1)
      : `-(${expression})`;
    justCalculated = false;
    updateDisplay();
  }

  function handleAction(action) {
    switch (action) {
      case "clear":
        clearAll();
        break;
      case "clear-entry":
        clearEntry();
        break;
      case "backspace":
        backspace();
        break;
      case "equals":
        calculate();
        break;
      case "sign":
        toggleSign();
        break;
      case "memory-clear":
        memory = 0;
        showToast("Memory cleared.");
        break;
      case "memory-recall":
        appendValue(String(memory));
        showToast("Memory recalled.");
        break;
      case "memory-add":
        try {
          memory += expression ? evaluate(expression) : lastResult;
          showToast("Added to memory.");
        } catch {
          showToast("Enter a valid calculation first.");
        }
        break;
      case "memory-subtract":
        try {
          memory -= expression ? evaluate(expression) : lastResult;
          showToast("Subtracted from memory.");
        } catch {
          showToast("Enter a valid calculation first.");
        }
        break;
      case "copy":
        navigator.clipboard
          ?.writeText(resultEl.textContent)
          .then(() => showToast("Result copied to clipboard."))
          .catch(() => showToast("Clipboard access is unavailable."));
        break;
    }
  }

  $("#keypad").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.action) handleAction(button.dataset.action);
    else if (button.dataset.value) appendValue(button.dataset.value);
  });

  document.querySelector(".utility-row").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (button) handleAction(button.dataset.action);
  });

  $("#theme-toggle").addEventListener("click", () => {
    const next = document.body.classList.contains("light") ? "dark" : "light";
    setTheme(next);
  });

  $("#angle-toggle").addEventListener("click", () => {
    angleMode = angleMode === "DEG" ? "RAD" : "DEG";
    $("#angle-toggle").textContent = angleMode;
    $("#mode-label").textContent =
      `${angleMode === "DEG" ? "STANDARD" : "RADIAN"} MODE`;
    saveStorage(STORAGE_KEYS.angle, angleMode);
    updateDisplay();
  });

  $("#clear-history").addEventListener("click", () => {
    if (!history.length) return;
    history = [];
    saveStorage(STORAGE_KEYS.history, history);
    renderHistory();
    showToast("History cleared.");
  });

  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[0-9.]$/.test(event.key)) appendValue(event.key);
    else if (event.key === "+") appendValue("+");
    else if (event.key === "-") appendValue("-");
    else if (event.key === "*") appendValue("×");
    else if (event.key === "/") {
      event.preventDefault();
      appendValue("÷");
    } else if (event.key === "(" || event.key === ")") appendValue(event.key);
    else if (event.key === "^") appendValue("^");
    else if (event.key === "Enter" || event.key === "=") {
      event.preventDefault();
      calculate();
    } else if (event.key === "Backspace") backspace();
    else if (event.key === "Escape") clearAll();
    else if (event.key === "%") appendValue("%");
  });

  $("#angle-toggle").textContent = angleMode;
  $("#mode-label").textContent =
    `${angleMode === "DEG" ? "STANDARD" : "RADIAN"} MODE`;
  setTheme(localStorage.getItem(STORAGE_KEYS.theme) || "dark");
  renderHistory();
  updateDisplay();
})();
