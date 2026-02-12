// Погода 34 — Netlify Serverless Telegram Bot (Webhook)
// Полный перенос логики с Python (aiogram) на Node.js (native fetch)

const BOT_TOKEN = process.env.BOT_TOKEN;
const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY;
const TG_API = `https://api.telegram.org/bot${BOT_TOKEN}`;

// ========== ГОРОДА ==========
const CITIES = {
    "lat=48.708&lon=44.513": { name: "Волгоград", emoji: "🏙" },
    "lat=48.818&lon=44.757": { name: "Волжский", emoji: "⚡️" },
    "lat=50.083&lon=45.4": { name: "Камышин", emoji: "🍉" },
    "lat=50.067&lon=43.233": { name: "Михайловка", emoji: "🚜" },
    "lat=50.8&lon=42.0": { name: "Урюпинск", emoji: "🐐" },
    "lat=49.773&lon=43.655": { name: "Фролово", emoji: "🛢" },
    "lat=48.691&lon=43.526": { name: "Калач-на-Дону", emoji: "⚓️" },
    "lat=47.583&lon=43.133": { name: "Котельниково", emoji: "🚂" },
    "lat=50.315&lon=44.807": { name: "Котово", emoji: "🌲" },
    "lat=48.608&lon=42.85": { name: "Суровикино", emoji: "🌾" },
    "lat=48.712&lon=44.572": { name: "Краснослободск", emoji: "🚤" },
    "lat=50.981&lon=44.767": { name: "Жирновск", emoji: "🛢" },
    "lat=50.533&lon=42.667": { name: "Новоаннинский", emoji: "🌻" },
    "lat=50.045&lon=46.883": { name: "Палласовка", emoji: "🐪" },
    "lat=49.058&lon=44.829": { name: "Дубовка", emoji: "🌳" },
    "lat=50.028&lon=45.46": { name: "Николаевск", emoji: "🍉" },
    "lat=48.705&lon=45.202": { name: "Ленинск", emoji: "🍅" },
    "lat=50.137&lon=45.211": { name: "Петров Вал", emoji: "🚂" },
    "lat=49.583&lon=42.733": { name: "Серафимович", emoji: "⛪️" },
    "lat=48.805&lon=44.476": { name: "Городище", emoji: "🛡" },
};

// ========== TELEGRAM API HELPERS ==========
async function tg(method, body) {
    const res = await fetch(`${TG_API}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    return res.json();
}

async function sendMessage(chatId, text, replyMarkup) {
    return tg("sendMessage", {
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
    });
}

async function editMessageText(chatId, messageId, text, replyMarkup) {
    return tg("editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
    });
}

async function answerCallbackQuery(callbackQueryId, text) {
    return tg("answerCallbackQuery", {
        callback_query_id: callbackQueryId,
        text,
    });
}

// ========== WEATHER API ==========
async function fetchWeather(lat, lon) {
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}&units=metric&lang=ru`;
    const res = await fetch(url);
    if (res.ok) return res.json();
    return null;
}

async function fetchForecast(lat, lon) {
    const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}&units=metric&lang=ru`;
    const res = await fetch(url);
    if (res.ok) return res.json();
    return null;
}

// ========== FORMATTING ==========
function getEmoji(wid) {
    if (wid >= 200 && wid <= 232) return "⛈";
    if (wid >= 300 && wid <= 321) return "🌧";
    if (wid >= 500 && wid <= 531) return "☔️";
    if (wid >= 600 && wid <= 622) return "❄️";
    if (wid >= 701 && wid <= 781) return "🌫";
    if (wid === 800) return "☀️";
    if (wid === 801) return "🌤";
    if (wid === 802) return "⛅️";
    if (wid >= 803 && wid <= 804) return "☁️";
    return "🌡";
}

function formatTemp(t) {
    const rounded = Math.round(t);
    return rounded > 0 ? `+${rounded}` : `${rounded}`;
}

function formatCurrent(data, name) {
    if (!data) return "⚠️ Ошибка данных погоды";
    const t = formatTemp(data.main.temp);
    const fl = formatTemp(data.main.feels_like);
    const desc = data.weather[0].description;
    const descCap = desc.charAt(0).toUpperCase() + desc.slice(1);
    const emoji = getEmoji(data.weather[0].id);
    return (
        `📍 <b>${name.toUpperCase()}</b>\n` +
        `➖➖➖➖➖➖➖➖➖➖\n` +
        `<b>${emoji} ${descCap}</b>\n\n` +
        `🌡 Температура: ${t}°C\n` +
        `🤔 Ощущается: ${fl}°C\n` +
        `💨 Ветер: ${data.wind.speed} м/с\n` +
        `💧 Влажность: ${data.main.humidity}%\n` +
        `➖➖➖➖➖➖➖➖➖➖`
    );
}

function formatForecast(data, name) {
    if (!data || !data.list) return "⚠️ Ошибка данных прогноза";
    let msg = `🗓 <b>ПРОГНОЗ: ${name.toUpperCase()}</b>\n➖➖➖➖➖➖➖➖\n`;
    const days = {};
    for (const item of data.list) {
        const dt = new Date(item.dt * 1000);
        const key = `${String(dt.getUTCDate()).padStart(2, "0")}.${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
        if (!days[key]) days[key] = item;
    }
    const entries = Object.entries(days).slice(0, 5);
    for (const [dt, v] of entries) {
        msg += `\n<b>${dt}</b>: ${formatTemp(v.main.temp)}°C, ${v.weather[0].description}`;
    }
    return msg;
}

// ========== KEYBOARDS ==========
function getMainKeyboard() {
    const buttons = [];
    const entries = Object.entries(CITIES);
    for (let i = 0; i < entries.length; i += 2) {
        const row = [];
        row.push({
            text: `${entries[i][1].emoji} ${entries[i][1].name}`,
            callback_data: `weather_${entries[i][0]}`,
        });
        if (entries[i + 1]) {
            row.push({
                text: `${entries[i + 1][1].emoji} ${entries[i + 1][1].name}`,
                callback_data: `weather_${entries[i + 1][0]}`,
            });
        }
        buttons.push(row);
    }
    return { inline_keyboard: buttons };
}

function getWeatherKeyboard(key) {
    return {
        inline_keyboard: [
            [{ text: "📅 Прогноз на 5 дней", callback_data: `forecast_${key}` }],
            [{ text: "🔙 Меню", callback_data: "home" }],
        ],
    };
}

function getBackKeyboard(key) {
    return {
        inline_keyboard: [
            [{ text: "🔙 Назад", callback_data: `weather_${key}` }],
        ],
    };
}

// ========== HANDLERS ==========
function parseCoords(key) {
    // key: "lat=48.708&lon=44.513"
    const parts = key.split("&");
    const lat = parts[0].replace("lat=", "");
    const lon = parts[1].replace("lon=", "");
    return { lat, lon };
}

async function handleStart(chatId) {
    const txt = "🌤 <b>ПОГОДА 34</b>\nВолгоградская область\n\nВыберите город из списка ниже:";
    await sendMessage(chatId, txt, getMainKeyboard());
}

async function handleWeather(chatId, messageId, key, callbackId) {
    const city = CITIES[key];
    if (!city) return;
    await answerCallbackQuery(callbackId, `Загружаю: ${city.name}`);
    const { lat, lon } = parseCoords(key);
    const data = await fetchWeather(lat, lon);
    const text = formatCurrent(data, city.name);
    await editMessageText(chatId, messageId, text, getWeatherKeyboard(key));
}

async function handleForecast(chatId, messageId, key, callbackId) {
    const city = CITIES[key];
    if (!city) return;
    await answerCallbackQuery(callbackId, `Прогноз: ${city.name}`);
    const { lat, lon } = parseCoords(key);
    const data = await fetchForecast(lat, lon);
    const text = formatForecast(data, city.name);
    await editMessageText(chatId, messageId, text, getBackKeyboard(key));
}

async function handleHome(chatId, messageId, callbackId) {
    await answerCallbackQuery(callbackId);
    const txt = "🌤 <b>ПОГОДА 34</b>\nВолгоградская область\n\nВыберите город из списка ниже:";
    await editMessageText(chatId, messageId, txt, getMainKeyboard());
}

// ========== NETLIFY HANDLER ==========
export const handler = async (event) => {
    if (event.httpMethod !== "POST") {
        return { statusCode: 200, body: "Bot is alive! Send POST from Telegram webhook." };
    }

    try {
        const update = JSON.parse(event.body);

        // Handle /start command
        if (update.message && update.message.text) {
            const text = update.message.text;
            const chatId = update.message.chat.id;

            if (text === "/start" || text.startsWith("/start ")) {
                await handleStart(chatId);
            }
        }

        // Handle callback queries (button presses)
        if (update.callback_query) {
            const cb = update.callback_query;
            const chatId = cb.message.chat.id;
            const messageId = cb.message.message_id;
            const data = cb.data;
            const callbackId = cb.id;

            if (data.startsWith("weather_")) {
                const key = data.replace("weather_", "");
                await handleWeather(chatId, messageId, key, callbackId);
            } else if (data.startsWith("forecast_")) {
                const key = data.replace("forecast_", "");
                await handleForecast(chatId, messageId, key, callbackId);
            } else if (data === "home") {
                await handleHome(chatId, messageId, callbackId);
            }
        }

        return { statusCode: 200, body: "OK" };
    } catch (err) {
        console.error("Error processing update:", err);
        return { statusCode: 200, body: "OK" }; // Always return 200 to Telegram
    }
};
