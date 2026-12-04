const STORAGE_KEY = "goodmeasure-v1";
const DEFAULT_GOALS = { calories: 2000, protein: 130, carbs: 220, fat: 65, water: 64 };
const MEALS = ["Breakfast", "Lunch", "Snack", "Dinner"];
const MEAL_SWAPS = [
	{ from: "Creamy takeout pasta", fromCalories: 780, name: "Lemony chickpea & spinach bowl", calories: 410, protein: 19, carbs: 58, fat: 11, description: "Chickpeas, spinach, cucumber, lemon, and a spoonful of herby yogurt." },
	{ from: "Cheeseburger and fries", fromCalories: 920, name: "Turkey burger lettuce wraps", calories: 460, protein: 34, carbs: 36, fat: 19, description: "A seasoned turkey patty with crunchy lettuce, tomato, and oven-roasted potatoes." },
	{ from: "Loaded chicken burrito", fromCalories: 850, name: "Chicken fajita bowl", calories: 480, protein: 38, carbs: 48, fat: 14, description: "Grilled chicken, peppers, black beans, salsa, and a little brown rice." },
];

const dateKey = (date) => {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
};

const today = new Date();
let selectedDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
let state = loadState();
let toastTimer;

function loadState() {
	try {
		const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
		if (saved && typeof saved === "object") {
			const goals = { ...DEFAULT_GOALS, ...(saved.goals || {}) };
			const days = saved.days && typeof saved.days === "object" ? saved.days : {};
			const water = saved.water && typeof saved.water === "object" ? saved.water : {};
			return { goals, days, water };
		}
	} catch (error) {
		console.warn("Could not load saved nutrition data.", error);
	}
	return { goals: { ...DEFAULT_GOALS }, days: {}, water: {} };
}

function saveState() {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
	} catch (error) {
		showToast("Could not save on this device.");
		console.warn("Could not save nutrition data.", error);
	}
}

function entriesFor(date = selectedDate) {
	return state.days[dateKey(date)] || [];
}

function sumEntries(entries) {
	return entries.reduce((sum, entry) => {
		sum.calories += Number(entry.calories) || 0;
		sum.protein += Number(entry.protein) || 0;
		sum.carbs += Number(entry.carbs) || 0;
		sum.fat += Number(entry.fat) || 0;
		return sum;
	}, { calories: 0, protein: 0, carbs: 0, fat: 0 });
}

function formatNumber(value) {
	return Math.round(value).toLocaleString();
}

function formatMacro(value) {
	return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
}

function render() {
	renderDate();
	renderTotals();
	renderWellness();
	renderFoodLog();
	renderWeek();
}

function renderDate() {
	const isToday = dateKey(selectedDate) === dateKey(today);
	const label = isToday ? "Today" : selectedDate.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
	document.querySelector("#date-label").textContent = `${label} · ${selectedDate.toLocaleDateString(undefined, { month: "long", day: "numeric" })}`;
}

function renderTotals() {
	const totals = sumEntries(entriesFor());
	const calorieGoal = Number(state.goals.calories) || DEFAULT_GOALS.calories;
	const consumed = Math.round(totals.calories);
	const remaining = calorieGoal - consumed;
	const percentage = Math.min(consumed / calorieGoal, 1);
	document.querySelector("#calories-eaten").textContent = formatNumber(consumed);
	document.querySelector("#calories-remaining").textContent = formatNumber(Math.abs(remaining));
	document.querySelector("#calories-remaining").nextElementSibling.textContent = remaining < 0 ? "over goal" : "left today";
	document.querySelector("#calorie-goal-label").textContent = `${formatNumber(calorieGoal)} kcal`;
	document.querySelector("#calorie-ring").style.setProperty("--progress", `${percentage * 360}deg`);
	document.querySelector("#calorie-ring").setAttribute("aria-label", `${formatNumber(consumed)} of ${formatNumber(calorieGoal)} calories consumed`);
	document.querySelector("#calorie-track-fill").style.width = `${percentage * 100}%`;

	["protein", "carbs", "fat"].forEach((macro) => {
		const goal = Number(state.goals[macro]) || DEFAULT_GOALS[macro];
		const value = totals[macro];
		document.querySelector(`#${macro}-value`).textContent = formatMacro(value);
		document.querySelector(`#${macro}-goal`).textContent = formatMacro(goal);
		document.querySelector(`#${macro}-fill`).style.width = `${Math.min(value / goal, 1) * 100}%`;
	});
}

function renderWellness() {
	const dayNumber = selectedDate.getDate();
	const idea = MEAL_SWAPS[dayNumber % MEAL_SWAPS.length];
	const recommendation = document.querySelector("#recommendation-content");
	recommendation.replaceChildren();

	const swap = document.createElement("p");
	swap.className = "swap-comparison";
	swap.textContent = `Instead of ${idea.from} · about ${formatNumber(idea.fromCalories)} kcal`;
	const recipeName = document.createElement("h3");
	recipeName.className = "recipe-name";
	recipeName.textContent = idea.name;
	const description = document.createElement("p");
	description.className = "recipe-description";
	description.textContent = idea.description;
	const details = document.createElement("div");
	details.className = "recipe-details";
	const calories = document.createElement("strong");
	calories.textContent = `~${formatNumber(idea.calories)} kcal`;
	const savings = document.createElement("span");
	savings.textContent = `about ${formatNumber(idea.fromCalories - idea.calories)} fewer`;
	details.append(calories, savings);
	const logButton = document.createElement("button");
	logButton.type = "button";
	logButton.className = "recipe-log-button";
	logButton.textContent = "Log this idea";
	logButton.addEventListener("click", () => logRecommendation(idea));
	recommendation.append(swap, recipeName, description, details, logButton);

	const waterTotal = Number(state.water[dateKey(selectedDate)]) || 0;
	const waterGoal = Number(state.goals.water) || DEFAULT_GOALS.water;
	const reachedGoal = waterTotal >= waterGoal;
	document.querySelector("#water-total").textContent = formatNumber(waterTotal);
	document.querySelector("#water-goal-label").textContent = formatNumber(waterGoal);
	document.querySelector("#water-track-fill").style.width = `${Math.min(waterTotal / waterGoal, 1) * 100}%`;
	const progress = document.querySelector("#water-progress");
	progress.setAttribute("aria-valuemax", String(waterGoal));
	progress.setAttribute("aria-valuenow", String(Math.min(waterTotal, waterGoal)));
	progress.setAttribute("aria-valuetext", `${formatNumber(waterTotal)} of ${formatNumber(waterGoal)} fluid ounces`);
	const feedback = document.querySelector("#water-feedback");
	feedback.classList.toggle("is-met", reachedGoal);
	feedback.textContent = reachedGoal
		? "👍 Daily water goal reached. Nice work!"
		: `${formatNumber(waterGoal - waterTotal)} fl oz to go. Every sip counts.`;
}

function renderFoodLog() {
	const entries = entriesFor();
	const groups = document.querySelector("#meal-groups");
	groups.replaceChildren();
	document.querySelector("#log-count").textContent = String(entries.length);
	document.querySelector("#empty-state").hidden = entries.length > 0;
	groups.hidden = entries.length === 0;

	MEALS.forEach((meal) => {
		const mealEntries = entries.filter((entry) => entry.meal === meal);
		if (mealEntries.length === 0) return;
		const section = document.createElement("section");
		section.className = "meal-group";
		const header = document.createElement("div");
		header.className = "meal-group-header";
		const title = document.createElement("span");
		title.className = "meal-name";
		title.textContent = meal;
		const total = document.createElement("span");
		total.className = "meal-total";
		total.textContent = `${formatNumber(sumEntries(mealEntries).calories)} kcal`;
		header.append(title, total);
		section.append(header);

		mealEntries.forEach((entry) => {
			const row = document.createElement("div");
			row.className = "food-row";
			const info = document.createElement("div");
			info.className = "food-info";
			const name = document.createElement("span");
			name.className = "food-name";
			name.textContent = entry.name;
			const macros = document.createElement("span");
			macros.className = "food-macros";
			macros.textContent = `P ${formatMacro(entry.protein)}g  ·  C ${formatMacro(entry.carbs)}g  ·  F ${formatMacro(entry.fat)}g`;
			info.append(name, macros);
			const calories = document.createElement("span");
			calories.className = "food-calories";
			calories.textContent = `${formatNumber(entry.calories)} kcal`;
			const remove = document.createElement("button");
			remove.type = "button";
			remove.className = "delete-food";
			remove.textContent = "×";
			remove.setAttribute("aria-label", `Remove ${entry.name}`);
			remove.addEventListener("click", () => removeFood(entry.id));
			row.append(info, calories, remove);
			section.append(row);
		});
		groups.append(section);
	});
}

function renderWeek() {
	const chart = document.querySelector("#week-chart");
	chart.replaceChildren();
	const dates = [];
	for (let offset = 6; offset >= 0; offset -= 1) {
		const date = new Date(selectedDate);
		date.setDate(selectedDate.getDate() - offset);
		dates.push(date);
	}
	const maxValue = Math.max(Number(state.goals.calories) || DEFAULT_GOALS.calories, ...dates.map((date) => sumEntries(entriesFor(date)).calories));
	const scaleMax = maxValue * 1.12;
	dates.forEach((date) => {
		const day = document.createElement("div");
		day.className = "chart-day";
		const wrap = document.createElement("div");
		wrap.className = "chart-bar-wrap";
		const bar = document.createElement("span");
		const isSelected = dateKey(date) === dateKey(selectedDate);
		bar.className = `chart-bar${isSelected ? " is-today" : ""}`;
		const calories = sumEntries(entriesFor(date)).calories;
		bar.style.height = `${Math.max(calories > 0 ? 4 : 0, Math.min(calories / scaleMax, 1) * 83)}px`;
		bar.setAttribute("aria-label", `${date.toLocaleDateString(undefined, { weekday: "long" })}: ${formatNumber(calories)} calories`);
		wrap.append(bar);
		const label = document.createElement("span");
		label.className = `chart-day-label${isSelected ? " is-today" : ""}`;
		label.textContent = date.toLocaleDateString(undefined, { weekday: "narrow" });
		day.append(wrap, label);
		chart.append(day);
	});

	const weekCalories = dates.reduce((sum, date) => sum + sumEntries(entriesFor(date)).calories, 0);
	const loggedDays = dates.filter((date) => entriesFor(date).length > 0).length;
	document.querySelector("#week-summary").textContent = loggedDays === 0 ? "A few small choices add up." : `${formatNumber(weekCalories)} calories logged across ${loggedDays} ${loggedDays === 1 ? "day" : "days"}.`;
	document.querySelector("#week-insight").textContent = loggedDays === 0 ? "Start with one meal. The rest can follow." : loggedDays >= 5 ? "Look at you, showing up for yourself." : "Every entry helps you see the bigger picture.";
	chart.setAttribute("aria-label", `Calories logged over seven days. ${loggedDays} days with food entries.`);
}

function openFoodDialog() {
	document.querySelector("#food-error").textContent = "";
	document.querySelector("#food-form").reset();
	document.querySelector("#food-dialog").showModal();
	document.querySelector("#food-name").focus();
}

function openGoalsDialog() {
	const form = document.querySelector("#goals-form");
	Object.entries({ ...DEFAULT_GOALS, ...state.goals }).forEach(([key, value]) => {
		form.elements.namedItem(key).value = value;
	});
	document.querySelector("#goals-error").textContent = "";
	document.querySelector("#goals-dialog").showModal();
}

function logRecommendation(idea) {
	const key = dateKey(selectedDate);
	state.days[key] ||= [];
	state.days[key].push({
		id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
		name: idea.name,
		meal: "Dinner",
		calories: idea.calories,
		protein: idea.protein,
		carbs: idea.carbs,
		fat: idea.fat,
	});
	saveState();
	render();
	showToast(`${idea.name} added to your log.`);
}

function addWater() {
	const portion = Number(document.querySelector("#water-portion").value);
	if (!Number.isFinite(portion) || portion <= 0) {
		showToast("Choose a valid water portion.");
		return;
	}
	const key = dateKey(selectedDate);
	state.water[key] = (Number(state.water[key]) || 0) + portion;
	saveState();
	renderWellness();
	showToast(`${formatNumber(portion)} fl oz of water added.`);
}

function addFood(event) {
	event.preventDefault();
	const form = event.currentTarget;
	if (!form.reportValidity()) return;
	const data = new FormData(form);
	const entry = {
		id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
		name: String(data.get("name")).trim(),
		meal: String(data.get("meal")),
		calories: Number(data.get("calories")),
		protein: Number(data.get("protein")),
		carbs: Number(data.get("carbs")),
		fat: Number(data.get("fat")),
	};
	if (!entry.name) {
		document.querySelector("#food-error").textContent = "Give this food a name first.";
		return;
	}
	const key = dateKey(selectedDate);
	state.days[key] ||= [];
	state.days[key].push(entry);
	saveState();
	render();
	document.querySelector("#food-dialog").close();
	showToast(`${entry.name} added to your log.`);
}

function removeFood(id) {
	const key = dateKey(selectedDate);
	state.days[key] = (state.days[key] || []).filter((entry) => entry.id !== id);
	if (state.days[key].length === 0) delete state.days[key];
	saveState();
	render();
	showToast("Food removed from your log.");
}

function saveGoals(event) {
	event.preventDefault();
	const form = event.currentTarget;
	if (!form.reportValidity()) return;
	const data = new FormData(form);
	const goals = Object.fromEntries(["calories", "protein", "carbs", "fat", "water"].map((key) => [key, Number(data.get(key))]));
	if (Object.values(goals).some((value) => !Number.isFinite(value) || value <= 0)) {
		document.querySelector("#goals-error").textContent = "Each goal needs to be greater than zero.";
		return;
	}
	state.goals = goals;
	saveState();
	render();
	document.querySelector("#goals-dialog").close();
	showToast("Daily goals updated.");
}

function showToast(message) {
	const toast = document.querySelector("#toast");
	toast.textContent = message;
	toast.classList.add("is-visible");
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

document.querySelector("#add-food-open").addEventListener("click", openFoodDialog);
document.querySelector("#empty-add").addEventListener("click", openFoodDialog);
document.querySelector("#goals-open").addEventListener("click", openGoalsDialog);
document.querySelector("#goals-edit-link").addEventListener("click", openGoalsDialog);
document.querySelector("#water-add").addEventListener("click", addWater);
document.querySelector("#food-form").addEventListener("submit", addFood);
document.querySelector("#goals-form").addEventListener("submit", saveGoals);
document.querySelector("#day-previous").addEventListener("click", () => {
	selectedDate.setDate(selectedDate.getDate() - 1);
	render();
});
document.querySelector("#day-next").addEventListener("click", () => {
	selectedDate.setDate(selectedDate.getDate() + 1);
	render();
});
document.querySelector("#date-label").addEventListener("click", () => {
	selectedDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
	render();
});
document.querySelectorAll("[data-close]").forEach((button) => {
	button.addEventListener("click", () => document.querySelector(`#${button.dataset.close}`).close());
});
document.querySelectorAll("dialog").forEach((dialog) => {
	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) dialog.close();
	});
});

render();

