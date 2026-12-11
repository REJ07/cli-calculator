// calculator  bayan

const currentEl = document.getElementById("current");
const previousEl = document.getElementById("previous");
const undoBtn = document.getElementById("undoBtn");
const historyPanel = document.getElementById("historyPanel");
const historyList = document.getElementById("historyList");

const SYMBOLS = { "+": "+", "-": "−", "*": "×", "/": "÷" };
const MAX_DIGITS = 15;

let current = "0";           // number being typed / shown
let previous = "";           // stored left-hand number
let operator = null;         // pending operator
let overwrite = false;       // next digit replaces the display
let awaitingOperand = false; // an operator was just pressed
let lastExpression = "";     // shown after pressing =
let undoState = null;        // what was on screen before AC
let history = loadHistory(); // saved calculations [{ expr, result }]

/* ---------- history storage ---------- */

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem("calc-history")) || [];
  } catch (e) {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem("calc-history", JSON.stringify(history));
  } catch (e) {
    // storage unavailable: history just won't survive a refresh
  }
}

/* ---------- helpers ---------- */

function clean(n) {
  // Removes floating point noise (0.1 + 0.2 -> 0.3)
  return String(parseFloat(n.toPrecision(12)));
}

function calculate(a, b, op) {
  const x = parseFloat(a);
  const y = parseFloat(b);
  switch (op) {
    case "+": return clean(x + y);
    case "-": return clean(x - y);
    case "*": return clean(x * y);
    case "/": return y === 0 ? "Error" : clean(x / y);
    default: return b;
  }
}

function formatNumber(value) {
  if (value === "Error" || value.includes("e")) return value;
  const [intPart, decPart] = value.split(".");
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decPart !== undefined ? `${withCommas}.${decPart}` : withCommas;
}

function render() {
  currentEl.textContent = formatNumber(current);
  previousEl.textContent = operator
    ? `${formatNumber(previous)} ${SYMBOLS[operator]}`
    : lastExpression;
}

function renderHistory() {
  historyList.innerHTML = "";

  if (history.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "No calculations yet";
    historyList.appendChild(empty);
    return;
  }

  history.forEach((item) => {
    const li = document.createElement("li");
    const small = document.createElement("small");
    const strong = document.createElement("strong");
    small.textContent = item.expr;
    strong.textContent = formatNumber(item.result);
    li.append(small, strong);

    // Tap an entry to bring its result back onto the screen
    li.addEventListener("click", () => {
      current = item.result;
      previous = "";
      operator = null;
      overwrite = true;
      awaitingOperand = false;
      lastExpression = "";
      historyPanel.classList.remove("open");
      render();
    });
    historyList.appendChild(li);
  });
}

function addHistory(expr, result) {
  if (result === "Error") return;
  history.unshift({ expr, result });
  history = history.slice(0, 20);
  saveHistory();
  renderHistory();
}

function startFresh() {
  if (current === "Error" || overwrite) {
    current = "0";
    overwrite = false;
    awaitingOperand = false;
    if (!operator) lastExpression = "";
  }
}

/* ---------- actions ---------- */

function appendDigit(digit) {
  startFresh();
  if (current === "0") {
    current = digit;
  } else if (current.replace(/[-.]/g, "").length < MAX_DIGITS) {
    current += digit;
  }
  render();
}

function appendDot() {
  startFresh();
  if (!current.includes(".")) current += ".";
  render();
}

function chooseOperator(op) {
  if (current === "Error") return;

  if (operator && !awaitingOperand) {
    previous = calculate(previous, current, operator);
    if (previous === "Error") {
      current = "Error";
      operator = null;
      previous = "";
      render();
      return;
    }
  } else if (!operator) {
    previous = current;
  }

  operator = op;
  current = previous;
  overwrite = true;
  awaitingOperand = true;
  lastExpression = "";
  render();
}

function equals() {
  if (!operator || awaitingOperand || current === "Error") return;

  const expr = `${formatNumber(previous)} ${SYMBOLS[operator]} ${formatNumber(current)}`;
  const result = calculate(previous, current, operator);

  operator = null;
  previous = "";
  current = result;
  overwrite = true;
  awaitingOperand = false;
  lastExpression = result === "Error" ? "" : `${expr} =`;
  addHistory(expr, result);
  render();
}

function clearAll() {
  // Remember what was on screen so UNDO can bring it back
  if (current !== "0" || operator) {
    undoState = { current, previous, operator, overwrite, awaitingOperand, lastExpression };
    undoBtn.disabled = false;
  }
  current = "0";
  previous = "";
  operator = null;
  overwrite = false;
  awaitingOperand = false;
  lastExpression = "";
  render();
}

function undoClear() {
  if (!undoState) return;
  ({ current, previous, operator, overwrite, awaitingOperand, lastExpression } = undoState);
  undoState = null;
  undoBtn.disabled = true;
  render();
}

function deleteLast() {
  if (current === "Error" || overwrite) return;
  current = current.slice(0, -1);
  if (current === "" || current === "-") current = "0";
  render();
}

function percent() {
  if (current === "Error") return;
  current = clean(parseFloat(current) / 100);
  overwrite = true;
  awaitingOperand = false;
  render();
}

function negate() {
  if (current === "Error" || current === "0") return;
  current = current.startsWith("-") ? current.slice(1) : "-" + current;
  render();
}

/* ---------- events ---------- */

// Mouse / touch
document.querySelector(".keys").addEventListener("click", (event) => {
  const btn = event.target.closest("button");
  if (!btn) return;

  if (btn.dataset.digit !== undefined) return appendDigit(btn.dataset.digit);
  if (btn.dataset.operator) return chooseOperator(btn.dataset.operator);

  switch (btn.dataset.action) {
    case "dot": return appendDot();
    case "equals": return equals();
    case "clear": return clearAll();
    case "delete": return deleteLast();
    case "percent": return percent();
    case "negate": return negate();
  }
});

undoBtn.addEventListener("click", undoClear);

document.getElementById("historyToggle").addEventListener("click", () => {
  historyPanel.classList.toggle("open");
});

document.getElementById("historyClose").addEventListener("click", () => {
  historyPanel.classList.remove("open");
});

document.getElementById("historyClear").addEventListener("click", () => {
  history = [];
  saveHistory();
  renderHistory();
});

// Keyboard support
document.addEventListener("keydown", (event) => {
  const k = event.key;
  if (/^[0-9]$/.test(k)) appendDigit(k);
  else if (k === ".") appendDot();
  else if (["+", "-", "*", "/"].includes(k)) {
    event.preventDefault();
    chooseOperator(k);
  } else if (k === "Enter" || k === "=") {
    event.preventDefault();
    equals();
  } else if (k === "Backspace") deleteLast();
  else if (k === "Escape") clearAll();
  else if (k === "%") percent();
  else if (k.toLowerCase() === "u") undoClear();
  else if (k.toLowerCase() === "h") historyPanel.classList.toggle("open");
});

renderHistory();
render();