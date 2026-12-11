const API = "https://api.open-meteo.com/v1/forecast";
const GEO = "https://geocoding-api.open-meteo.com/v1/search";
const AIR = "https://air-quality-api.open-meteo.com/v1/air-quality";
const $ = (id) => document.getElementById(id);
const DEFAULT_PLACE = { city: "Бишкек", country: "Кыргызстан", latitude: 42.8746, longitude: 74.5698 };
const safeRead = (key, fallback) => { try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; } catch { return fallback; } };
const savedPlace = safeRead("weatherly-current-place", DEFAULT_PLACE);
const state = { ...savedPlace, data: null, air: null, favorites: safeRead("weatherly-favorites", []) };

const weatherText = code => ({0:"Ясно",1:"Преимущественно ясно",2:"Переменная облачность",3:"Пасмурно",45:"Туман",48:"Изморозевый туман",51:"Лёгкая морось",53:"Морось",55:"Сильная морось",61:"Небольшой дождь",63:"Умеренный дождь",65:"Сильный дождь",71:"Небольшой снег",73:"Умеренный снег",75:"Сильный снег",80:"Ливень",81:"Ливень",82:"Сильный ливень",95:"Гроза",96:"Гроза с градом",99:"Гроза с градом"}[code] || "Переменная погода");
const weatherIcon = code => code===0?"☀️":code<=2?"🌤️":code===3?"☁️":code<=48?"🌫️":code<=67?"🌧️":code<=77?"❄️":code<=82?"🌦️":"⛈️";
const round = n => Math.round(n);
function setStatus(ok, label){$("api-status").classList.toggle("online",ok);$("api-status").lastChild.textContent=label;}
function showToast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2400);}
function localTime(iso){return iso?new Date(iso).toLocaleTimeString("ru-RU", {hour:"2-digit",minute:"2-digit"}):"--";}
function dayName(iso){return new Date(iso+"T12:00:00").toLocaleDateString("ru-RU", {weekday:"short"});}
function navigate(view){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.view===view));document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===view+"-view"));window.scrollTo({top:0,behavior:"smooth"});}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.view)));
document.querySelectorAll("[data-jump]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.jump)));
$("refresh-btn").addEventListener("click",()=>loadWeather(true));

async function loadWeather(showMessage=false){
  setStatus(false,"Обновляем…");
  try{
    const params=new URLSearchParams({latitude:state.latitude,longitude:state.longitude,current:"temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",hourly:"temperature_2m,precipitation_probability,weather_code",daily:"weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum",timezone:"auto",forecast_days:"7"});
    const [weather,air]=await Promise.all([
      fetch(`${API}?${params}`).then(r=>{if(!r.ok)throw Error("Weather API request failed");return r.json();}),
      fetch(`${AIR}?latitude=${state.latitude}&longitude=${state.longitude}&current=european_aqi,us_aqi,pm2_5`).then(r=>r.ok?r.json():null).catch(()=>null)
    ]);
    state.data=weather;state.air=air;renderWeather();setStatus(true,"Данные обновлены");
    if(showMessage)showToast("Погода успешно обновлена");
  }catch(error){setStatus(false,"Нет связи с сервисом погоды");showToast("Не удалось загрузить погоду. Проверьте подключение к интернету.");console.error(error);}
}
function renderWeather(){
  const d=state.data,c=d.current,day=d.daily;
  $("home-city").textContent=state.city;$("detail-city").textContent=state.city;
  $("home-temp").textContent=round(c.temperature_2m);$("home-condition").textContent=weatherText(c.weather_code);
  $("home-feels").textContent=round(c.apparent_temperature)+"°C";$("home-location").textContent=`${state.city}, ${state.country}`;
  $("home-date").textContent=new Date().toLocaleDateString("ru-RU", {weekday:"long",month:"long",day:"numeric"}).toUpperCase();
  renderOutfit(c, day);
  updateFavoriteButton();
  $("home-updated").textContent="Обновлено: "+localTime(c.time);
  $("detail-summary").textContent=`${round(c.temperature_2m)}°C  |  ${weatherText(c.weather_code)}`;
  $("feels-value").textContent=round(c.apparent_temperature)+"°";$("humidity-value").textContent=c.relative_humidity_2m+"%";
  $("wind-value").textContent=round(c.wind_speed_10m)+" km/h";$("wind-text").textContent="Скорость ветра сейчас";
  $("rain-value").textContent=Number(c.precipitation).toFixed(1)+" мм";
  $("uv-value").textContent=day.uv_index_max[0]??"--";$("uv-text").textContent="Максимальный УФ-индекс за сегодня";
  $("sunrise-value").textContent=localTime(day.sunrise[0]);$("sunset-value").textContent="Sunset "+localTime(day.sunset[0]);
  const aqi=state.air?.current?.us_aqi ?? state.air?.current?.european_aqi;
  $("aqi-value").textContent=aqi??"N/A";$("aqi-text").textContent=aqi==null?"Данные о качестве воздуха недоступны":aqi<=50?"Хорошее · Низкий риск для здоровья":aqi<=100?"Умеренное":aqi<=150?"Вредно для чувствительных групп":"Плохое · Высокий риск для здоровья";
  $("aqi-meter").style.width=aqi==null?"0%":Math.min(100,aqi/2)+"%";
  const times=d.hourly.time,now=new Date(c.time).getTime(),start=times.findIndex(t=>new Date(t).getTime()>=now);
  $("hourly-list").innerHTML=Array.from({length:6},(_,i)=>{const n=Math.max(0,start)+i;return `<div class="hour"><small>${i===0?"СЕЙЧАС":localTime(times[n])}</small><div class="weather-icon">${weatherIcon(d.hourly.weather_code[n])}</div><strong>${round(d.hourly.temperature_2m[n])}°</strong><span>Вероятность осадков: ${d.hourly.precipitation_probability[n]??0}%</span></div>`}).join("");
  $("daily-list").innerHTML=day.time.map((date,i)=>`<div class="day-row"><span>${i===0?"Сегодня":dayName(date)}</span><span class="day-icon">${weatherIcon(day.weather_code[i])}</span><span class="muted">${round(day.temperature_2m_min[i])}°</span><strong class="muted">${round(day.temperature_2m_max[i])}°</strong></div>`).join("");
}
function renderOutfit(current, daily){
  const temp = Number(current.apparent_temperature ?? current.temperature_2m);
  const code = Number(current.weather_code);
  const rain = Number(current.precipitation ?? 0) > 0 || [51,53,55,61,63,65,80,81,82,95,96,99].includes(code);
  const wind = Number(current.wind_speed_10m ?? 0);
  const uv = Number(daily.uv_index_max?.[0] ?? 0);
  let title, advice, icon;
  if (temp <= -5) { title="Одевайтесь потеплее"; advice="Наденьте термобельё, тёплую утеплённую куртку или пальто, шапку, шарф и перчатки. Выберите тёплую обувь с нескользящей подошвой."; icon="🧣"; }
  else if (temp <= 5) { title="Лучше надеть тёплую верхнюю одежду"; advice="Наденьте свитер, тёплую куртку или пальто, длинные брюки и закрытую обувь. При необходимости добавьте шапку."; icon="🧥"; }
  else if (temp <= 13) { title="Одевайтесь слоями"; advice="Подойдут одежда с длинным рукавом, лёгкая куртка или кардиган, брюки и удобная закрытая обувь."; icon="🧥"; }
  else if (temp <= 21) { title="Подойдёт лёгкая многослойная одежда"; advice="Можно надеть футболку или лёгкий верх с брюками либо юбкой. Возьмите тонкую кофту на случай прохлады."; icon="👕"; }
  else { title="Выбирайте лёгкую одежду"; advice="Выбирайте лёгкую дышащую одежду: футболку, шорты или лёгкое платье. Не забывайте пить воду."; icon="🩳"; }
  if (rain) advice += " Возьмите зонт или непромокаемую куртку.";
  if (wind >= 25) advice += " На улице ветрено — добавьте ветронепроницаемый верхний слой.";
  if (uv >= 6) advice += " Высокий УФ-индекс: используйте солнцезащитный крем, очки и головной убор.";
  $("outfit-icon").textContent=icon;$("outfit-title").textContent=title;$("outfit-text").textContent=advice;
}
function persistCurrentPlace(){ localStorage.setItem("weatherly-current-place", JSON.stringify({city:state.city,country:state.country,latitude:state.latitude,longitude:state.longitude})); }
function updateFavoriteButton(){
  const saved=state.favorites.some(p=>p.latitude===state.latitude && p.longitude===state.longitude);
  const btn=$("favorite-current-btn");if(!btn)return;
  btn.textContent=saved?"★ В избранном":"☆ В избранное";btn.setAttribute("aria-pressed",String(saved));
}
function renderFavorites(){
  const host=$("favorites-list");if(!host)return;
  if(!state.favorites.length){host.innerHTML='<p class="empty-favorites">Your saved cities will appear here.</p>';return;}
  host.innerHTML=state.favorites.map((p,i)=>`<div class="favorite-item"><button class="city-card favorite-open" data-index="${i}" type="button"><span><strong>${escapeHTML(p.city)}</strong><small>${escapeHTML(p.country||"")}</small></span><b>↗</b></button><button class="remove-favorite" data-remove="${i}" type="button" aria-label="Удалить город ${escapeHTML(p.city)} из избранного">×</button></div>`).join("");
  host.querySelectorAll(".favorite-open").forEach(b=>b.addEventListener("click",()=>selectLocation(state.favorites[Number(b.dataset.index)])));
  host.querySelectorAll(".remove-favorite").forEach(b=>b.addEventListener("click",()=>{state.favorites.splice(Number(b.dataset.remove),1);localStorage.setItem("weatherly-favorites",JSON.stringify(state.favorites));renderFavorites();updateFavoriteButton();showToast("Город удалён из избранного");}));
}
function escapeHTML(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("favorite-current-btn").addEventListener("click",()=>{
  const index=state.favorites.findIndex(p=>p.latitude===state.latitude && p.longitude===state.longitude);
  if(index>=0){state.favorites.splice(index,1);showToast("Город удалён из избранного");}
  else{state.favorites.push({city:state.city,country:state.country,latitude:state.latitude,longitude:state.longitude});showToast("Город добавлен в избранное");}
  localStorage.setItem("weatherly-favorites",JSON.stringify(state.favorites));renderFavorites();updateFavoriteButton();
});
$("location-btn").addEventListener("click",()=>{
  if(!("geolocation" in navigator)){showToast("Этот браузер не поддерживает определение местоположения");return;}
  const btn=$("location-btn");btn.disabled=true;btn.textContent="Определяем местоположение…";
  navigator.geolocation.getCurrentPosition(async pos=>{
    try{
      const {latitude,longitude}=pos.coords;
      const results=await fetch(`${GEO}?latitude=${latitude}&longitude=${longitude}&count=1&language=ru&format=json`).then(r=>r.ok?r.json():{});
      const place=results.results?.[0]||{name:"Моё местоположение",country:"",latitude,longitude};
      await selectLocation({...place,city:place.name||"Моё местоположение",latitude,longitude});
      showToast("Показываем погоду для вашего местоположения");
    }catch(e){showToast("Не удалось загрузить местную погоду");}
    finally{btn.disabled=false;btn.textContent="◎ Моё местоположение";}
  },err=>{
    const messages={1:"Доступ к местоположению запрещён. Разрешите его в настройках браузера.",2:"Не удалось определить местоположение. Попробуйте ещё раз.",3:"Время ожидания истекло. Попробуйте ещё раз."};
    showToast(messages[err.code]||"Не удалось определить местоположение");btn.disabled=false;btn.textContent="◎ Моё местоположение";
  },{enableHighAccuracy:false,timeout:12000,maximumAge:300000});
});
async function searchCity(name){
  const response=await fetch(`${GEO}?name=${encodeURIComponent(name)}&count=8&language=ru&format=json`);
  if(!response.ok)throw Error("Не удалось выполнить поиск города");
  const result=await response.json();
  return result.results||[];
}
$("search-form").addEventListener("submit",async e=>{
  e.preventDefault();const query=$("city-search").value.trim();if(!query)return;
  $("search-message").textContent="Ищем город…";
  try{
    const results=await searchCity(query);
    if(!results.length){$("search-message").textContent="Город не найден. Проверьте написание.";return;}
    $("city-results").innerHTML=results.map((r,i)=>`<button class="city-card result-card" data-index="${i}"><span><strong>${r.name}</strong><small>${[r.admin1,r.country].filter(Boolean).join(", ")}</small></span><b>↗</b></button>`).join("");
    $("search-message").textContent=`Found ${results.length} location${results.length===1?"":"а"}. Select one to view its weather.`;
    document.querySelectorAll(".result-card").forEach(b=>b.addEventListener("click",()=>selectLocation(results[Number(b.dataset.index)])));
  }catch(err){$("search-message").textContent="Не удалось выполнить поиск. Попробуйте ещё раз.";console.error(err);}
});
async function selectLocation(place){
  state.city=place.city||place.name;state.country=place.country||"";state.latitude=Number(place.latitude);state.longitude=Number(place.longitude);
  persistCurrentPlace();navigate("home");await loadWeather();updateFavoriteButton();
}
document.querySelectorAll(".city-card[data-city]").forEach(b=>b.addEventListener("click",async()=>{
  const name=b.dataset.city;
  try{const places=await searchCity(name);if(places[0])selectLocation(places[0]);}catch(e){showToast("Не удалось найти этот город");}
}));
renderFavorites();
persistCurrentPlace();
loadWeather();
