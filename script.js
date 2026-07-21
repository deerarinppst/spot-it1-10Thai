"use strict";

const THAI_DIGITS = ["๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙", "๑๐"];
const COLORS = ["#dc4f63", "#e27a22", "#248f68", "#397fd3", "#8459c7", "#d54b9a"];
const TOTAL_ROUNDS = 50;
const POSITIONS = {
  5: [[50,20],[25,42],[73,43],[37,72],[67,72]],
  6: [[50,19],[25,38],[74,38],[25,68],[73,68],[50,52]]
};

const cards = document.querySelector("#cards");
const cardLeft = document.querySelector("#cardLeft");
const cardRight = document.querySelector("#cardRight");
const scoreElement = document.querySelector("#score");
const roundsElement = document.querySelector("#rounds");
const messageElement = document.querySelector("#message");
const soundButton = document.querySelector("#soundButton");

let score = 0;
let rounds = 0;
let answer = 1;
let locked = false;
let soundEnabled = true;
let feedbackTimer = null;
let audioContext = null;
let roundDeck = [];

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function sample(items, count) { return shuffle(items).slice(0, count); }

function createRound() {
  const all = Array.from({ length: 10 }, (_, index) => index + 1);
  const common = sample(all, 1)[0];
  const remaining = all.filter(value => value !== common);
  const leftCount = Math.random() < .5 ? 5 : 6;
  // With only ten possible values, two six-item cards cannot have exactly one
  // match (they would require eleven distinct values in total).
  const rightCount = leftCount === 6 ? 5 : (Math.random() < .5 ? 5 : 6);
  const leftOnly = sample(remaining, leftCount - 1);
  const availableForRight = remaining.filter(value => !leftOnly.includes(value));
  const rightOnly = sample(availableForRight, rightCount - 1);
  const round = { common, left: shuffle([common, ...leftOnly]), right: shuffle([common, ...rightOnly]) };

  // Guard against future changes accidentally breaking the Spot It rules.
  if (!isValidRound(round)) throw new Error("สร้างโจทย์ไม่ถูกต้อง");
  return round;
}

function isValidRound(round) {
  const inRange = value => Number.isInteger(value) && value >= 1 && value <= 10;
  const validCard = values => values.length >= 5 && values.length <= 6 && new Set(values).size === values.length && values.every(inRange);
  const matches = round.left.filter(value => round.right.includes(value));
  return validCard(round.left) && validCard(round.right) && matches.length === 1 && matches[0] === round.common;
}

function renderCard(element, values) {
  element.replaceChildren();
  const spots = shuffle(POSITIONS[values.length]);
  values.forEach((value, index) => {
    const button = document.createElement("button");
    const [baseX, baseY] = spots[index];
    const size = values.length === 6 ? 26 + Math.random() * 5 : 27 + Math.random() * 7;
    button.type = "button";
    button.className = "number";
    button.dataset.value = String(value);
    button.textContent = THAI_DIGITS[value - 1];
    button.setAttribute("aria-label", `เลข ${THAI_DIGITS[value - 1]}`);
    button.style.setProperty("--x", `${baseX + (Math.random() * 4 - 2)}%`);
    button.style.setProperty("--y", `${baseY + (Math.random() * 4 - 2)}%`);
    button.style.setProperty("--size", `${size}%`);
    button.style.setProperty("--rotation", `${Math.round(Math.random() * 36 - 18)}deg`);
    button.style.setProperty("--color", COLORS[(value + index) % COLORS.length]);
    button.addEventListener("click", handleGuess);
    element.append(button);
  });
}

function nextRound() {
  clearTimeout(feedbackTimer);
  locked = false;
  cards.className = "cards";
  messageElement.className = "message";
  messageElement.textContent = "หาเลขที่เหมือนกัน!";
  if (rounds >= TOTAL_ROUNDS) {
    locked = true;
    messageElement.className = "message correct";
    messageElement.textContent = `จบเกม! ได้ ${score} คะแนน 🎉`;
    return;
  }
  const round = roundDeck[rounds];
  answer = round.common;
  renderCard(cardLeft, round.left);
  renderCard(cardRight, round.right);
}

function handleGuess(event) {
  if (locked) return;
  const selected = Number(event.currentTarget.dataset.value);
  if (selected === answer) {
    locked = true;
    score += 1;
    rounds += 1;
    scoreElement.textContent = String(score);
    roundsElement.textContent = `${rounds} / ${TOTAL_ROUNDS}`;
    cards.classList.add("correct");
    document.querySelectorAll(`.number[data-value="${answer}"]`).forEach(node => node.classList.add("correct-answer"));
    messageElement.className = "message correct";
    messageElement.textContent = "ถูกต้อง! 🎉";
    playTone(true);
    feedbackTimer = setTimeout(nextRound, 1000);
  } else {
    cards.classList.add("wrong");
    event.currentTarget.classList.remove("shake");
    void event.currentTarget.offsetWidth;
    event.currentTarget.classList.add("shake");
    messageElement.className = "message wrong";
    messageElement.textContent = "ลองอีกครั้ง";
    playTone(false);
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      cards.classList.remove("wrong");
      messageElement.className = "message";
      messageElement.textContent = "หาเลขที่เหมือนกัน!";
    }, 700);
  }
}

function playTone(correct) {
  if (!soundEnabled) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = correct ? "sine" : "triangle";
    oscillator.frequency.setValueAtTime(correct ? 523 : 220, now);
    if (correct) oscillator.frequency.setValueAtTime(659, now + .1);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(.13, now + .015);
    gain.gain.exponentialRampToValueAtTime(.0001, now + (correct ? .28 : .2));
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + (correct ? .3 : .22));
  } catch (_) { /* The game remains fully playable if audio is unavailable. */ }
}

soundButton.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundButton.setAttribute("aria-pressed", String(soundEnabled));
  soundButton.setAttribute("aria-label", soundEnabled ? "ปิดเสียง" : "เปิดเสียง");
  soundButton.firstChild.textContent = soundEnabled ? "🔊 " : "🔇 ";
});

document.querySelector("#newGameButton").addEventListener("click", () => {
  score = 0;
  rounds = 0;
  scoreElement.textContent = "0";
  roundsElement.textContent = `0 / ${TOTAL_ROUNDS}`;
  roundDeck = Array.from({ length: TOTAL_ROUNDS }, createRound);
  nextRound();
});

roundDeck = Array.from({ length: TOTAL_ROUNDS }, createRound);
nextRound();
