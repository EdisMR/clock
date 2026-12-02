const elementToAnimate = document.getElementById("date-time-animations");
const triggerAnimationButton = document.querySelector(".ask-btn");

const animationsArray = [
	"shake-animation",
	"disappear-animation",
	"run-animation",
	"fall-animation",
	"wave-animation",
	"small-text-animation",
	"rotate-horizontal-animation",
	"volteado-animation",
	"gira-animation",
	"perspective-animation",
	"matrix3d-animation"
]


/* event listener when animation ends, to remove the animation class */
elementToAnimate.addEventListener("animationend", function () {
	this.classList.remove(this.classList[0]);
	runningAnimation = false;
});

/* add random animation */
function addRandomAnimation() {
	if (runningAnimation) return;
	runningAnimation = true;
	const randomIndex = Math.floor(Math.random() * animationsArray.length);
	const animationClass = animationsArray[randomIndex];
	elementToAnimate.classList.add(animationClass);
}

var runningAnimation = false;
triggerAnimationButton.addEventListener("click", () => {
	addRandomAnimation();
});


function displayBorders(){
	var elements = document.all;
	for (var i = 0; i < elements.length; i++) {
		/* random color */
		const r = Math.floor(Math.random() * 256);
		const g = Math.floor(Math.random() * 256);
		const b = Math.floor(Math.random() * 256);
		elements[i].style.border = `1px solid rgb(${r}, ${g}, ${b})`;
	}
}