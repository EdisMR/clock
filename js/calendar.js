const yearDisplay = document.getElementById('yearDisplay');
const monthsGrid = document.getElementById('monthsGrid');
const prevYearBtn = document.getElementById('prevYearBtn');
const nextYearBtn = document.getElementById('nextYearBtn');
const yearContainer = document.querySelector('.year-container');

let currentYear = new Date().getFullYear();

const monthsNames = [
	"Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
	"Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

function renderYearView() {
	// Actualizar etiqueta del año principal
	yearDisplay.textContent = currentYear;
	monthsGrid.innerHTML = '';

	const today = new Date();

	// Generar los 12 meses
	for (let m = 0; m < 12; m++) {
		const monthCard = document.createElement('div');
		monthCard.classList.add('mini-month');

		// Título del mes
		const title = document.createElement('div');
		title.classList.add('mini-month-title');
		title.textContent = monthsNames[m];
		monthCard.appendChild(title);

		// Días de la semana (D a S)
		const weekdays = document.createElement('div');
		weekdays.classList.add('mini-weekdays');
		['D', 'L', 'M', 'X', 'J', 'V', 'S'].forEach(day => {
			const span = document.createElement('span');
			span.textContent = day;
			weekdays.appendChild(span);
		});
		monthCard.appendChild(weekdays);

		// Cuadrícula de días
		const daysContainer = document.createElement('div');
		daysContainer.classList.add('mini-days-grid');

		const firstDayIndex = new Date(currentYear, m, 1).getDay();
		const totalDaysCurrent = new Date(currentYear, m + 1, 0).getDate();
		const totalDaysPrev = new Date(currentYear, m, 0).getDate();

		// 1. Días del mes anterior (relleno inicial)
		for (let i = firstDayIndex; i > 0; i--) {
			const dayNum = totalDaysPrev - i + 1;
			const cell = createMiniDay(dayNum, true);
			daysContainer.appendChild(cell);
		}

		// 2. Días del mes actual
		for (let i = 1; i <= totalDaysCurrent; i++) {
			const cell = createMiniDay(i, false);

			if (
				i === today.getDate() &&
				m === today.getMonth() &&
				currentYear === today.getFullYear()
			) {
				cell.classList.add('today');
			}

			daysContainer.appendChild(cell);
		}

		// 3. Días del mes siguiente (completar cuadrícula a 35 o 42 celdas)
		const totalRendered = firstDayIndex + totalDaysCurrent;
		const remaining = totalRendered <= 35 ? 35 - totalRendered : 42 - totalRendered;
		for (let i = 1; i <= remaining; i++) {
			const cell = createMiniDay(i, true);
			daysContainer.appendChild(cell);
		}

		monthCard.appendChild(daysContainer);
		monthsGrid.appendChild(monthCard);
	}
	// Desplazarse al mes actual si el año coincide
	scrollToCurrentDate();
	triggeryearContainerAnimation();
}

function createMiniDay(dayNum, isOutside) {
	const cell = document.createElement('div');
	cell.classList.add('mini-day');
	if (isOutside) {
		cell.classList.add('outside');
	}
	cell.textContent = dayNum;
	return cell;
}

// Navegación de años
prevYearBtn.addEventListener('click', () => {
	currentYear--;
	renderYearView();

});

nextYearBtn.addEventListener('click', () => {
	currentYear++;
	renderYearView();

});

// Inicializar vista al cargar
renderYearView();

function scrollToCurrentDate() {
	const today = new Date();
	if (today.getFullYear() === currentYear) {
		const monthIndex = today.getMonth();
		const monthCard = monthsGrid.children[monthIndex];
		if (monthCard) {
			monthCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
		}
	}
}


/* animate year change */
var animationTriggered = false
function triggeryearContainerAnimation() {
	if (!animationTriggered) {
		yearContainer.classList.add('transition-appear');
		animationTriggered = true;
	}
}
yearContainer.addEventListener('animationend', () => {
	yearContainer.classList.remove('transition-appear');
	animationTriggered = false;
})


window.addEventListener('keydown', (event) => {
	if (event.key === 'ArrowLeft') {
		prevYearBtn.click();
	}
	else if (event.key === 'ArrowRight') {
		nextYearBtn.click();
	}
});


function displayBorders() {
	var elements = document.all;
	for (var i = 0; i < elements.length; i++) {
		/* random color */
		const r = Math.floor(Math.random() * 256);
		const g = Math.floor(Math.random() * 256);
		const b = Math.floor(Math.random() * 256);
		elements[i].style.border = `1px solid rgb(${r}, ${g}, ${b})`;
	}
}