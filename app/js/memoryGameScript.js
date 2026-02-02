const cards = document.querySelectorAll('.memory-card');
const reStartGameDiv = document.getElementById('reStartGame');
const reStartGameBtn = document.getElementById('reStartGamebtn');
const volumeBtn = document.querySelector(".volume i");
const timerDisplay = document.getElementById("timerOn");
const timerAvailable = localStorage.getItem("focusFuelTime");
// Timer
let timerInterval;
let timeLeft = timerAvailable; // 2 minutes

let hasFlippedCard = false;
let lockBoard = false;
let firstCard = null;
let secondCard = null;
// 🎵 Sounds
const winSound = new Audio('./images/success.mp3');
const celebrateSound = new Audio('./images/claps.mp3');
const bgMusic = new Audio('./images/audio/GameplayScreenFocusFuel_V3.mp3');

bgMusic.loop = true;

let isMuted = false;

volumeBtn.addEventListener("click", () => {
    isMuted = !isMuted;

    if (isMuted) {
        bgMusic.pause();
        volumeBtn.classList.remove("fa-volume-high");
        volumeBtn.classList.add("fa-volume-xmark");
    } else {
        bgMusic.play().catch(() => { });
        volumeBtn.classList.remove("fa-volume-xmark");
        volumeBtn.classList.add("fa-volume-high");
    }
});

reStartGameDiv.style.display = 'none';
bgMusic.volume = 0.5;
bgMusic.play().catch(err => console.warn('Autoplay blocked until user interacts:', err));
startTimer();
// TIMER FUNCTIONS
function startTimer() {
    timeLeft = timerAvailable;
    timerDisplay.textContent = formatTime(timeLeft);
    timerInterval = setInterval(() => {
        timeLeft--;
        timerDisplay.textContent = formatTime(timeLeft);

        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            handleTimeUp();
        }
    }, 1000);
}

function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? "0" + s : s}`;
}

function handleTimeUp() {
    // alert("⏳ Time's up! Redirecting to home screen...");
    timerDisplay.textContent = "Time's Up";
    setTimeout(() => {
        window.electronAPI.navigate("index"); // change this to your home page path
    }, 1000)
}

// GAME LOGIC
const flipCard = (e) => {
    if (lockBoard) return;

    const card = e.currentTarget;
    if (card === firstCard) return;

    card.classList.add('flip');

    if (!hasFlippedCard) {
        hasFlippedCard = true;
        firstCard = card;
        return;
    }

    secondCard = card;
    checkForMatch();
};

const checkForMatch = () => {
    const isMatch = firstCard.dataset.framework === secondCard.dataset.framework;
    isMatch ? disableCards() : unflipCards();
};

const disableCards = () => {

    winSound.currentTime = 0;
    winSound.play().catch((err) => console.warn('Audio play prevented:', err));

    firstCard.removeEventListener('click', flipCard);
    secondCard.removeEventListener('click', flipCard);

    resetBoard();

    // 🎉 Check if all cards are flipped
    const allFlipped = [...cards].every((card) => card.classList.contains('flip'));

    if (allFlipped) {
        clearInterval(timerInterval); // STOP TIMER ON WIN

        setTimeout(() => {
            bgMusic.pause();
            bgMusic.currentTime = 0;

            celebrateSound.currentTime = 0;
            celebrateSound
                .play()
                .catch((err) => console.warn('Audio play prevented:', err));

            reStartGameDiv.style.display = 'block';
        }, 600);
    }
};

const unflipCards = () => {
    lockBoard = true;
    setTimeout(() => {
        firstCard.classList.remove('flip');
        secondCard.classList.remove('flip');
        resetBoard();
    }, 400);
};

const resetBoard = () => {
    [hasFlippedCard, lockBoard] = [false, false];
    [firstCard, secondCard] = [null, null];
};

// Shuffle cards (IIFE)
(() => {
    cards.forEach((card) => {
        const randomPos = Math.floor(Math.random() * cards.length);
        card.style.order = randomPos;
    });
})();

// Attach click listeners
cards.forEach((card) => card.addEventListener('click', flipCard));

// RESTART GAME BUTTON
reStartGameBtn.addEventListener("click", () => {

    celebrateSound.pause();
    celebrateSound.currentTime = 0;

    bgMusic.currentTime = 0;
    bgMusic.play().catch(err => console.warn('Audio play prevented:', err));

    reStartGameDiv.style.display = 'none';

    cards.forEach((card) => {
        card.classList.remove('flip');
        card.addEventListener('click', flipCard);
    });

    cards.forEach((card) => {
        const randomPos = Math.floor(Math.random() * cards.length);
        card.style.order = randomPos;
    });

    resetBoard();

    clearInterval(timerInterval); // Stop old timer
    startTimer(); // Start new 2-min timer
});
