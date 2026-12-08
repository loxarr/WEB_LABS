const WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast";
const GEOCODING_API_URL = "https://geocoding-api.open-meteo.com/v1/search";
const STORAGE_KEY = "weather-app-state-v1";

const weatherDescriptions = {
  0: ["Ясно", "☀️"],
  1: ["Преимущественно ясно", "🌤️"],
  2: ["Переменная облачность", "⛅"],
  3: ["Пасмурно", "☁️"],
  45: ["Туман", "🌫️"],
  48: ["Изморозь", "🌫️"],
  51: ["Слабая морось", "🌦️"],
  53: ["Морось", "🌦️"],
  55: ["Сильная морось", "🌧️"],
  56: ["Слабая ледяная морось", "🌧️"],
  57: ["Ледяная морось", "🌧️"],
  61: ["Небольшой дождь", "🌦️"],
  63: ["Дождь", "🌧️"],
  65: ["Сильный дождь", "🌧️"],
  66: ["Слабый ледяной дождь", "🌧️"],
  67: ["Ледяной дождь", "🌧️"],
  71: ["Небольшой снег", "🌨️"],
  73: ["Снег", "🌨️"],
  75: ["Сильный снег", "❄️"],
  77: ["Снежные зёрна", "🌨️"],
  80: ["Небольшой ливень", "🌦️"],
  81: ["Ливень", "🌧️"],
  82: ["Сильный ливень", "⛈️"],
  85: ["Небольшой снегопад", "🌨️"],
  86: ["Сильный снегопад", "❄️"],
  95: ["Гроза", "⛈️"],
  96: ["Гроза с градом", "⛈️"],
  99: ["Сильная гроза с градом", "⛈️"],
};

const elements = {
  addCityButton: document.querySelector('[data-action="add-city"]'),
  refreshButton: document.querySelector('[data-action="refresh"]'),
  updatedTime: document.querySelector(".updated-time time"),
  locations: document.querySelector("#locations"),
  weatherPanel: document.querySelector("#weather-panel"),
  appState: document.querySelector("#app-state"),
  stateTitle: document.querySelector("#state-title"),
  stateMessage: document.querySelector("#state-message"),
  stateRetry: document.querySelector("#state-retry"),
  currentDate: document.querySelector("#current-date"),
  currentTitle: document.querySelector("#current-weather-title"),
  currentIcon: document.querySelector("#current-icon"),
  currentTemperature: document.querySelector("#current-temperature"),
  currentDescription: document.querySelector("#current-description"),
  currentFeelsLike: document.querySelector("#current-feels-like"),
  currentWind: document.querySelector("#current-wind"),
  currentHumidity: document.querySelector("#current-humidity"),
  currentPressure: document.querySelector("#current-pressure"),
  modalBackdrop: document.querySelector('[data-modal="city"]'),
  modal: document.querySelector(".modal"),
  modalTitle: document.querySelector("#city-modal-title"),
  modalDescription: document.querySelector(".modal__description"),
  closeModalButton: document.querySelector('[data-action="close-modal"]'),
  cityForm: document.querySelector(".city-form"),
  cityInput: document.querySelector("#city-input"),
  citySuggestions: document.querySelector("#city-suggestions"),
  cityError: document.querySelector("#city-error"),
};

let locations = [];
let activeLocationId = null;
let selectedCity = null;
let suggestionResults = [];
let suggestionTimer = null;
let weatherController = null;
let geocodingController = null;
let modalIsRequired = false;
let modalReturnFocus = null;

function getWeatherInfo(code) {
  return weatherDescriptions[code] || ["Нет описания", "🌡️"];
}

function formatTemperature(value) {
  if (!Number.isFinite(value)) return "—";
  return `${Math.round(value)}°`.replace("-", "−");
}

function formatDate(dateString, options) {
  const date = new Date(`${dateString}T12:00:00`);
  return new Intl.DateTimeFormat("ru-RU", options).format(date);
}

function setAppState(type, title, message) {
  elements.weatherPanel.hidden = true;
  elements.appState.hidden = false;
  elements.appState.classList.toggle("app-state--error", type === "error");
  elements.stateTitle.textContent = title;
  elements.stateMessage.textContent = message;
  elements.stateRetry.hidden = type !== "error" || !getActiveLocation();
  elements.refreshButton.disabled = type === "loading" || !getActiveLocation();
}

function showWeather() {
  elements.appState.hidden = true;
  elements.weatherPanel.hidden = false;
  elements.refreshButton.disabled = false;
}

function makeLocationId(location) {
  return `${location.latitude.toFixed(4)}:${location.longitude.toFixed(4)}`;
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        locations,
        activeLocationId,
      }),
    );
  } catch (error) {
    console.warn("Не удалось сохранить состояние приложения", error);
  }
}

function restoreState() {
  try {
    const savedState = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!savedState || !Array.isArray(savedState.locations)) return false;

    const restoredLocations = savedState.locations
      .filter(
        (location) =>
          location &&
          typeof location.label === "string" &&
          location.label.trim() &&
          Number.isFinite(location.latitude) &&
          Number.isFinite(location.longitude) &&
          location.latitude >= -90 &&
          location.latitude <= 90 &&
          location.longitude >= -180 &&
          location.longitude <= 180,
      )
      .map((location) => ({
        id: makeLocationId(location),
        label: location.label,
        latitude: location.latitude,
        longitude: location.longitude,
        type: location.type === "geolocation" ? "geolocation" : "city",
      }));

    if (restoredLocations.length === 0) return false;

    locations = restoredLocations.filter(
      (location, index, list) => list.findIndex((item) => item.id === location.id) === index,
    );
    activeLocationId = locations.some((location) => location.id === savedState.activeLocationId)
      ? savedState.activeLocationId
      : locations[0].id;
    renderLocations();
    return true;
  } catch (error) {
    console.warn("Не удалось восстановить состояние приложения", error);
    return false;
  }
}

function addLocation(location) {
  const id = makeLocationId(location);
  const existingLocation = locations.find((item) => item.id === id);

  if (existingLocation) {
    activeLocationId = existingLocation.id;
    renderLocations();
    saveState();
    return existingLocation;
  }

  const newLocation = { ...location, id };
  locations.push(newLocation);
  activeLocationId = id;
  renderLocations();
  saveState();
  return newLocation;
}

function removeLocation(locationId) {
  if (locations.length <= 1) return;

  const removedIndex = locations.findIndex((location) => location.id === locationId);
  const removedLocation = locations[removedIndex];
  if (!removedLocation || removedLocation.type !== "city") return;

  const wasActive = removedLocation.id === activeLocationId;
  locations = locations.filter((location) => location.id !== locationId);

  if (wasActive) {
    activeLocationId = locations[Math.min(removedIndex, locations.length - 1)].id;
  }

  renderLocations();
  saveState();

  if (wasActive) loadWeather();
}

function renderLocations() {
  elements.locations.replaceChildren();

  locations.forEach((location) => {
    const item = document.createElement("span");
    const canRemove = location.type === "city" && locations.length > 1;
    item.className = "location-item";
    item.classList.toggle("location-item--removable", canRemove);

    const button = document.createElement("button");
    button.className = "location-chip";
    button.classList.toggle("location-chip--active", location.id === activeLocationId);
    button.type = "button";
    button.dataset.locationId = location.id;
    button.setAttribute("aria-pressed", String(location.id === activeLocationId));
    button.textContent = location.label;
    item.append(button);

    if (canRemove) {
      const removeButton = document.createElement("button");
      removeButton.className = "location-remove";
      removeButton.type = "button";
      removeButton.dataset.removeLocationId = location.id;
      removeButton.setAttribute("aria-label", `Удалить город ${location.label}`);
      removeButton.textContent = "×";
      item.append(removeButton);
    }

    elements.locations.append(item);
  });
}

function getActiveLocation() {
  return locations.find((location) => location.id === activeLocationId) || null;
}

function buildWeatherUrl(location) {
  const params = new URLSearchParams({
    latitude: location.latitude,
    longitude: location.longitude,
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "weather_code",
      "pressure_msl",
      "wind_speed_10m",
    ].join(","),
    daily: ["weather_code", "temperature_2m_max", "temperature_2m_min"].join(","),
    timezone: "auto",
    forecast_days: "3",
    wind_speed_unit: "ms",
  });

  return `${WEATHER_API_URL}?${params}`;
}

async function loadWeather(location = getActiveLocation()) {
  if (!location) return;

  weatherController?.abort();
  weatherController = new AbortController();
  setAppState("loading", "Получаем прогноз", `Загружаем погоду для «${location.label}».`);

  try {
    const response = await fetch(buildWeatherUrl(location), {
      signal: weatherController.signal,
    });

    if (!response.ok) {
      throw new Error(`Weather request failed: ${response.status}`);
    }

    const data = await response.json();
    renderWeather(location, data);
  } catch (error) {
    if (error.name === "AbortError") return;
    setAppState(
      "error",
      "Не удалось загрузить прогноз",
      "Проверьте соединение и нажмите «Обновить», чтобы попробовать снова.",
    );
  }
}

function renderWeather(location, data) {
  if (!data.current || !data.daily?.time?.length) {
    throw new Error("Weather response has an unexpected format");
  }

  const currentInfo = getWeatherInfo(data.current.weather_code);
  elements.currentTitle.textContent = location.label;
  elements.currentDate.textContent = `Сегодня, ${formatDate(data.daily.time[0], {
    day: "numeric",
    month: "long",
  })}`;
  elements.currentIcon.textContent = currentInfo[1];
  elements.currentTemperature.textContent = formatTemperature(data.current.temperature_2m);
  elements.currentDescription.textContent = currentInfo[0];
  elements.currentFeelsLike.textContent = `Ощущается как ${formatTemperature(data.current.apparent_temperature)}`;
  elements.currentWind.textContent = `${data.current.wind_speed_10m.toLocaleString("ru-RU", {
    maximumFractionDigits: 1,
  })} м/с`;
  elements.currentHumidity.textContent = `${Math.round(data.current.relative_humidity_2m)}%`;
  elements.currentPressure.textContent = `${Math.round(data.current.pressure_msl * 0.750062)} мм`;

  document.querySelectorAll("[data-forecast-day]").forEach((card) => {
    const dayIndex = Number(card.dataset.forecastDay);
    const dateString = data.daily.time[dayIndex];
    const weatherInfo = getWeatherInfo(data.daily.weather_code[dayIndex]);

    card.querySelector(".forecast-card__day").textContent =
      dayIndex === 1
        ? "Завтра"
        : formatDate(dateString, { weekday: "long" }).replace(/^./, (letter) => letter.toUpperCase());
    card.querySelector(".forecast-card__date").textContent = formatDate(dateString, {
      day: "numeric",
      month: "long",
    });
    card.querySelector(".weather-icon").textContent = weatherInfo[1];
    card.querySelector(".forecast-card__temperature strong").textContent = formatTemperature(
      data.daily.temperature_2m_max[dayIndex],
    );
    card.querySelector(".forecast-card__temperature span").textContent = formatTemperature(
      data.daily.temperature_2m_min[dayIndex],
    );
    card.querySelector(".forecast-card__description").textContent = weatherInfo[0];
  });

  const updatedAt = new Date();
  const updatedTime = updatedAt.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
  elements.updatedTime.textContent = updatedTime;
  elements.updatedTime.dateTime = updatedAt.toISOString();
  showWeather();
}

function openCityModal(required = false) {
  if (elements.modalBackdrop.hidden) modalReturnFocus = document.activeElement;
  modalIsRequired = required;
  selectedCity = null;
  suggestionResults = [];
  elements.cityForm.reset();
  elements.cityError.hidden = true;
  elements.cityInput.setAttribute("aria-invalid", "false");
  elements.cityInput.setAttribute("aria-expanded", "false");
  elements.citySuggestions.hidden = true;
  elements.citySuggestions.replaceChildren();
  elements.closeModalButton.hidden = required;
  elements.modalTitle.textContent = required ? "Выберите город" : "Добавить город";
  elements.modalDescription.textContent = required
    ? "Доступ к геопозиции не получен. Выберите город, чтобы загрузить прогноз."
    : "Начните вводить название и выберите город из списка.";
  elements.modalBackdrop.hidden = false;
  document.body.classList.add("modal-open");
  window.setTimeout(() => elements.cityInput.focus(), 0);
}

function closeCityModal() {
  if (modalIsRequired && locations.length === 0) return;
  window.clearTimeout(suggestionTimer);
  geocodingController?.abort();
  elements.modalBackdrop.hidden = true;
  elements.cityInput.setAttribute("aria-expanded", "false");
  document.body.classList.remove("modal-open");

  const returnFocus =
    modalReturnFocus instanceof HTMLElement && !elements.modal.contains(modalReturnFocus)
      ? modalReturnFocus
      : elements.addCityButton;
  modalReturnFocus = null;
  returnFocus.focus();
}

function renderCitySuggestions(results) {
  elements.citySuggestions.replaceChildren();
  suggestionResults = results;

  results.forEach((city, index) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const details = [city.admin1, city.country].filter(Boolean).join(", ");
    button.type = "button";
    button.setAttribute("role", "option");
    button.dataset.cityIndex = String(index);
    button.textContent = details ? `${city.name}, ${details}` : city.name;
    item.append(button);
    elements.citySuggestions.append(item);
  });

  elements.citySuggestions.hidden = results.length === 0;
  elements.cityInput.setAttribute("aria-expanded", String(results.length > 0));
}

async function searchCities(query) {
  geocodingController?.abort();
  geocodingController = new AbortController();

  const params = new URLSearchParams({
    name: query,
    count: "6",
    language: "ru",
    format: "json",
  });

  try {
    const response = await fetch(`${GEOCODING_API_URL}?${params}`, {
      signal: geocodingController.signal,
    });
    if (!response.ok) throw new Error(`Geocoding request failed: ${response.status}`);
    const data = await response.json();
    renderCitySuggestions(data.results || []);
  } catch (error) {
    if (error.name === "AbortError") return;
    elements.cityError.textContent = "Не удалось получить список городов. Попробуйте ещё раз.";
    elements.cityError.hidden = false;
    elements.cityInput.setAttribute("aria-invalid", "true");
    renderCitySuggestions([]);
  }
}

function requestUserLocation() {
  setAppState("loading", "Определяем местоположение", "Разрешите браузеру доступ к геопозиции.");

  if (!navigator.geolocation) {
    setAppState("error", "Геолокация недоступна", "Выберите город вручную.");
    openCityModal(true);
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const location = addLocation({
        label: "Текущее местоположение",
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        type: "geolocation",
      });
      loadWeather(location);
    },
    () => {
      setAppState("error", "Не удалось определить местоположение", "Выберите город вручную.");
      openCityModal(true);
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
  );
}

elements.addCityButton.addEventListener("click", () => openCityModal(false));
elements.closeModalButton.addEventListener("click", closeCityModal);
elements.refreshButton.addEventListener("click", () => loadWeather());
elements.stateRetry.addEventListener("click", () => loadWeather());

elements.locations.addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-remove-location-id]");
  if (removeButton) {
    removeLocation(removeButton.dataset.removeLocationId);
    return;
  }

  const button = event.target.closest("[data-location-id]");
  if (!button || button.dataset.locationId === activeLocationId) return;
  activeLocationId = button.dataset.locationId;
  renderLocations();
  saveState();
  loadWeather();
});

elements.modalBackdrop.addEventListener("click", (event) => {
  if (event.target === elements.modalBackdrop) closeCityModal();
});

document.addEventListener("keydown", (event) => {
  if (elements.modalBackdrop.hidden) return;

  if (event.key === "Escape") {
    closeCityModal();
    return;
  }

  if (event.key !== "Tab") return;

  const focusableElements = Array.from(
    elements.modal.querySelectorAll('button:not([disabled]), input:not([disabled])'),
  ).filter((element) => !element.hidden && element.getClientRects().length > 0);

  if (focusableElements.length === 0) return;
  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];

  if (event.shiftKey && document.activeElement === firstElement) {
    event.preventDefault();
    lastElement.focus();
  } else if (!event.shiftKey && document.activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus();
  }
});

elements.cityInput.addEventListener("input", () => {
  selectedCity = null;
  elements.cityError.hidden = true;
  elements.cityInput.setAttribute("aria-invalid", "false");
  window.clearTimeout(suggestionTimer);
  const query = elements.cityInput.value.trim();

  if (query.length < 2) {
    geocodingController?.abort();
    renderCitySuggestions([]);
    return;
  }

  suggestionTimer = window.setTimeout(() => searchCities(query), 300);
});

elements.citySuggestions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-city-index]");
  if (!button) return;
  selectedCity = suggestionResults[Number(button.dataset.cityIndex)];
  const details = [selectedCity.admin1, selectedCity.country].filter(Boolean).join(", ");
  elements.cityInput.value = details ? `${selectedCity.name}, ${details}` : selectedCity.name;
  elements.cityError.hidden = true;
  elements.cityInput.setAttribute("aria-invalid", "false");
  elements.citySuggestions.hidden = true;
  elements.cityInput.setAttribute("aria-expanded", "false");
});

elements.cityForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!selectedCity) {
    elements.cityError.textContent = "Выберите существующий город из списка.";
    elements.cityError.hidden = false;
    elements.cityInput.setAttribute("aria-invalid", "true");
    return;
  }

  const location = addLocation({
    label: selectedCity.name,
    latitude: selectedCity.latitude,
    longitude: selectedCity.longitude,
    type: "city",
  });
  modalIsRequired = false;
  closeCityModal();
  loadWeather(location);
});

if (restoreState()) {
  loadWeather();
} else {
  requestUserLocation();
}
