// --------------------------------------------------------
// TIME TRACKING TOOL – verze s Inter fonty
// - intro s nickem
// - stránka klientů (plus jako bublina, text "Kliknutím na plus přidáš klienta")
// - detail klienta: projekty, podúkoly, scroll, rozkliknuté poznámky
// - export do "PDF" přes tiskové okno (HTML tabulka)
// --------------------------------------------------------

let appScreen = "intro"; // "intro" | "clients" | "clientDetail"
const STORAGE_KEY = "tt_app_v5";

let appData = {
  nickname: "",
  clients: [] // { name, color, textColor, entries:[{project,year,month,day,hours,note}] }
};

// fonty
let fontBold;
let fontLight;

// UI elementy
let nicknameInput, introStartButton;
let projectInput, dateInput, hoursInput, noteInput, addButton;
let monthSelect, yearSelect, exportButton;

// stavy
let currentClientIndex = null;
let detailScrollOffset = 0;
let detailScrollMax = 0;
let expandedProjects = {}; // { clientIndex: { projectName: true } }
let expandedNotes = {};    // { clientIndex: { entryIndex: true } }

// scroll klientů
let clientsScrollOffset = 0;
let clientsScrollMax = 0;

// zóny
let clientCardZones = [];
let clientGearZones = [];
let clientMenuIndex = null;
let clientMenuZones = [];
let colorPickerActive = false;
let colorPickerClientIndex = null;
let colorPickerZones = [];

let projectZones = [];
let detailClickZones = [];

// barvy
const BG_COLOR = "#e1e2e3";
const OUTLINE = "#262626";
const OUTLINE_WEIGHT = 2;

const CLIENT_COLORS = [
  "#D3FF33", "#FF5B22", "#AEE6ED", "#DBB8FF", "#3939FF",
  "#191919", "#5C6B3D", "#FF2BBF", "#7369DC", "#FF285F",
  "#5A7D78", "#7885FF", "#B7C8E9", "#1A3F3F"
];

const monthNames = [
  "Leden","Únor","Březen","Duben","Květen","Červen",
  "Červenec","Srpen","Září","Říjen","Listopad","Prosinec"
];

// --------------------------------------------------------
// PRELOAD – fonty
// --------------------------------------------------------
function preload() {
  fontBold = loadFont("Inter_24pt-SemiBold.ttf");
  fontLight = loadFont("Inter_24pt-Light.ttf");
}

// --------------------------------------------------------
// SETUP
// --------------------------------------------------------
function setup() {
  createCanvas(windowWidth, windowHeight);

  loadAppData();
  createUI();

  if (appData.nickname && appData.nickname.trim() !== "") {
    appScreen = "clients";
    showClientsUI();
  } else {
    appScreen = "intro";
    showIntroUI();
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// --------------------------------------------------------
// Storage
// --------------------------------------------------------
function loadAppData() {
  let raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      appData = JSON.parse(raw);
    } catch (e) {
      appData = { nickname: "", clients: [] };
    }
  }
}

function saveAppData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

// --------------------------------------------------------
// UI elementy
// --------------------------------------------------------
function createUI() {
  // Intro
  nicknameInput = createInput("");
  nicknameInput.attribute("placeholder", "Zadej svoje jméno / nick");
  nicknameInput.value(appData.nickname || "");
  styleInput(nicknameInput);

  introStartButton = createButton("Pokračovat");
  styleButton(introStartButton);
  introStartButton.mousePressed(handleIntroStart);

  // Detail klienta – formulář
  projectInput = createInput("");
  projectInput.attribute("placeholder", "Název projektu");
  styleInput(projectInput);

  dateInput = createInput("");
  dateInput.attribute("type", "date");
  styleInput(dateInput);

  hoursInput = createInput("");
  hoursInput.attribute("placeholder", "Hodiny (např. 1.5)");
  styleInput(hoursInput);

  noteInput = createInput("");
  noteInput.attribute("placeholder", "Poznámka k podúkolu");
  styleInput(noteInput);

  // kratší text, budeme ho stylovat v drawClientDetailScreen
  addButton = createButton("Přidat");
  styleButton(addButton);
  addButton.mousePressed(addEntryForCurrentClient);

  monthSelect = createSelect();
  styleSelect(monthSelect);
  monthSelect.option("Všechny měsíce", "all");
  for (let i = 0; i < 12; i++) monthSelect.option(monthNames[i], String(i + 1));

  yearSelect = createSelect();
  styleSelect(yearSelect);
  yearSelect.option("Všechny roky", "all");
  for (let y = 2023; y <= 2032; y++) yearSelect.option(String(y), String(y));
  yearSelect.option("Přidat rok…", "addYear");
  yearSelect.changed(handleYearSelectChange);

  exportButton = createButton("Exportovat");
  styleButton(exportButton);
  exportButton.mousePressed(exportCurrentView);

  hideDetailInputs();
  exportButton.hide();
}

function styleInput(el) {
  el.style("border", "none");
  el.style("outline", "none");
  el.style("background", "transparent");
  el.style("font-family", "Inter, system-ui, sans-serif");
  el.style("font-size", "14px");
}

function styleButton(el) {
  el.style("border", "none");
  el.style("outline", "none");
  el.style("background", "transparent");
  el.style("font-family", "Inter, system-ui, sans-serif");
  el.style("font-size", "13px");
  el.style("cursor", "pointer");
}

function styleSelect(el) {
  el.style("border", "none");
  el.style("outline", "none");
  el.style("background", "transparent");
  el.style("font-family", "Inter, system-ui, sans-serif");
  el.style("font-size", "13px");
}

// --------------------------------------------------------
// Přepínání UI
// --------------------------------------------------------
function showIntroUI() {
  nicknameInput.show();
  introStartButton.show();
  hideDetailInputs();
  exportButton.hide();
}

function showClientsUI() {
  nicknameInput.hide();
  introStartButton.hide();
  hideDetailInputs();
  exportButton.hide();
  appScreen = "clients";
  clientsScrollOffset = 0;
  clientsScrollMax = 0;
}

function showClientDetailUI() {
  nicknameInput.hide();
  introStartButton.hide();
  showDetailInputs();
  exportButton.show();
  appScreen = "clientDetail";
  detailScrollOffset = 0;
  detailScrollMax = 0;
}

function hideDetailInputs() {
  projectInput.hide();
  dateInput.hide();
  hoursInput.hide();
  noteInput.hide();
  addButton.hide();
  monthSelect.hide();
  yearSelect.hide();
}

function showDetailInputs() {
  projectInput.show();
  dateInput.show();
  hoursInput.show();
  noteInput.show();
  addButton.show();
  monthSelect.show();
  yearSelect.show();
}

// --------------------------------------------------------
// Intro logika
// --------------------------------------------------------
function handleIntroStart() {
  let nick = nicknameInput.value().trim();
  if (!nick) {
    alert("Zadej prosím svoje jméno nebo přezdívku.");
    return;
  }
  appData.nickname = nick;
  saveAppData();
  showClientsUI();
}

// --------------------------------------------------------
// DRAW
// --------------------------------------------------------
function draw() {
  background(BG_COLOR);

  if (appScreen === "intro") {
    drawIntroScreen();
  } else if (appScreen === "clients") {
    drawClientsScreen();
  } else if (appScreen === "clientDetail") {
    drawClientDetailScreen();
  }
}

// --------------------------------------------------------
// INTRO obrazovka
// --------------------------------------------------------
function drawIntroScreen() {
  let bubbleW = min(420, width * 0.9);
  let bubbleH = 200;
  let x = (width - bubbleW) / 2;
  let y = (height - bubbleH) / 2;

  stroke(OUTLINE);
  strokeWeight(OUTLINE_WEIGHT);
  noFill();
  rect(x, y, bubbleW, bubbleH, 40);

  noStroke();
  fill(OUTLINE);
  textFont(fontBold);
  textAlign(CENTER, TOP);
  textSize(24);
  text("Time tracking tool", x + bubbleW / 2, y + 26);

  let inputW = bubbleW * 0.7;
  let inputH = 34;
  let inputX = x + (bubbleW - inputW) / 2;
  let inputY = y + 80;

  stroke(OUTLINE);
  noFill();
  rect(inputX, inputY, inputW, inputH, inputH / 2);

  nicknameInput.position(inputX + 10, inputY + 7);
  nicknameInput.size(inputW - 20, inputH - 14);

  let btnW = 140;
  let btnH = 36;
  let btnX = x + (bubbleW - btnW) / 2;
  let btnY = inputY + inputH + 20;

  stroke(OUTLINE);
  noFill();
  rect(btnX, btnY, btnW, btnH, btnH / 2);

  introStartButton.position(btnX + 20, btnY + 8);
  introStartButton.size(btnW - 40, btnH - 16);
}

// --------------------------------------------------------
// CLIENTS screen
// --------------------------------------------------------
function drawClientsScreen() {
  let centerW = min(430, width * 0.9);
  let x = (width - centerW) / 2;

  let headerY = 20;
  let headerSize = width < 480 ? 11 : 13;

  // název toolu vlevo nahoře
  noStroke();
  fill(OUTLINE);
  textFont(fontBold);
  textSize(headerSize);
  textAlign(LEFT, TOP);
  text("Time tracking tool", 20, headerY);

  // nick vpravo nahoře – tučně
  if (appData.nickname) {
    textAlign(RIGHT, TOP);
    textFont(fontBold);
    text(appData.nickname, width - 20, headerY);
  }

  // instrukce uprostřed, tučně
  textFont(fontBold);
  textSize(headerSize);
  textAlign(CENTER, TOP);
  let instrY = headerY;
  if (width <= 500) instrY = headerY + 22;
  text("Kliknutím na plus přidáš klienta", width / 2, instrY);

  // plus bublina POSUNUTÁ NÍŽ, VĚTŠÍ PLUS A OPTICKÝ STŘED
  let plusR = 28;
  let plusCx = width / 2;
  let plusCy = instrY + 70; // větší mezera mezi textem a pluskem

  stroke(OUTLINE);
  strokeWeight(OUTLINE_WEIGHT);
  fill(OUTLINE);
  circle(plusCx, plusCy, plusR * 2);

  noStroke();
  fill("#ffffff");
  textFont(fontBold);
  textSize(32); // větší plus
  textAlign(CENTER, CENTER);
  text("+", plusCx, plusCy - 5); // lehce nahoru kvůli optickému středu

  clientCardZones = [];
  clientGearZones = [];
  clientMenuZones = [];
  colorPickerZones = [];

  clientCardZones.push({
    x: plusCx - plusR,
    y: plusCy - plusR,
    w: plusR * 2,
    h: plusR * 2,
    index: "add"
  });

  // seznam klientů – se scroll offsetem, POSUNUTÝ NÍŽ
  let clients = appData.clients;
  let cardH = 90;
  let gap = 18;

  let baseCardY = plusCy + plusR + 30; // větší mezera pod pluskem
  let visibleBottom = height - 20;

  for (let i = 0; i < clients.length; i++) {
    let c = clients[i];
    let yLogical = baseCardY + i * (cardH + gap);
    let y = yLogical - clientsScrollOffset;

    if (y + cardH < baseCardY - 40 || y > visibleBottom) continue;

    stroke(OUTLINE);
    strokeWeight(OUTLINE_WEIGHT);
    fill(c.color || CLIENT_COLORS[i % CLIENT_COLORS.length]);
    rect(x, y, centerW, cardH, 36);

    let tCol = c.textColor || getContrastingTextColor(c.color);
    noStroke();
    fill(tCol);
    textFont(fontBold);
    textSize(18);
    textAlign(LEFT, TOP);
    text(c.name || "Bezejmenný klient", x + 22, y + 18);

    textFont(fontLight);
    textSize(13);
    let total = computeTotalHoursForClient(c).toFixed(2).replace(".", ",") + " h";
    text("Celkem: " + total, x + 22, y + 48);

    clientCardZones.push({ x, y, w: centerW, h: cardH, index: i });

    let gSize = 28;
    let gx = x + centerW - gSize - 14;
    let gy = y + 16;
    drawGearIcon(gx + gSize / 2, gy + gSize / 2, gSize - 6);
    clientGearZones.push({ x: gx, y: gy, w: gSize, h: gSize, index: i });
  }

  // spočítat maximální scroll
  let totalHeightBelow = clients.length > 0
    ? (cardH + gap) * clients.length - gap
    : 0;
  let visibleHeight = max(0, visibleBottom - baseCardY);
  clientsScrollMax = max(0, totalHeightBelow - visibleHeight);

  if (clientMenuIndex !== null && !colorPickerActive) {
    drawClientMenu();
  }
  if (colorPickerActive) {
    drawColorPickerOverlay();
  }
}

function computeTotalHoursForClient(client) {
  if (!client.entries) return 0;
  return client.entries.reduce((s, e) => s + (e.hours || 0), 0);
}

// --------------------------------------------------------
// Client edit menu – větší bublina, aby se vše vešlo
// --------------------------------------------------------
function drawClientMenu() {
  let clients = appData.clients;
  if (!clients[clientMenuIndex]) return;
  let c = clients[clientMenuIndex];

  let btnCount = 5;
  let btnH = 32;
  let gap = 8;
  let topPadding = 80;
  let bottomPadding = 50;
  let base = 60;
  let neededH = base + topPadding + btnCount * (btnH + gap) + bottomPadding;

  let wBox = min(360, width - 40);
  let hBox = min(neededH, height - 40);
  let x = (width - wBox) / 2;
  let y = (height - hBox) / 2;

  noStroke();
  fill(0, 0, 0, 80);
  rect(0, 0, width, height);

  stroke(OUTLINE);
  strokeWeight(OUTLINE_WEIGHT);
  fill(BG_COLOR);
  rect(x, y, wBox, hBox, 30);

  noStroke();
  fill(OUTLINE);
  textFont(fontBold);
  textSize(18);
  textAlign(LEFT, TOP);
  text("Upravit klienta", x + 18, y + 16);

  textFont(fontLight);
  textSize(13);
  text("Klient: " + c.name, x + 18, y + 42);

  clientMenuZones = [];

  let btnW = wBox - 36;
  let bx = x + 18;
  let by = y + 80;

  function menuBtn(label, action) {
    stroke(OUTLINE);
    strokeWeight(OUTLINE_WEIGHT);
    noFill();
    rect(bx, by, btnW, btnH, 16);
    noStroke();
    fill(OUTLINE);
    textFont(fontLight);
    textSize(13);
    textAlign(CENTER, CENTER);
    text(label, bx + btnW / 2, by + btnH / 2);
    clientMenuZones.push({ x: bx, y: by, w: btnW, h: btnH, action });
    by += btnH + gap;
  }

  menuBtn("Přejmenovat klienta", "rename");
  menuBtn("Změnit barvu", "color");
  menuBtn("Posunout nahoru", "up");
  menuBtn("Posunout dolů", "down");
  menuBtn("Smazat klienta", "delete");

  // zavřít
  let closeY = y + hBox - 38;
  stroke(OUTLINE);
  noFill();
  rect(bx, closeY, btnW, 28, 16);
  noStroke();
  fill(OUTLINE);
  textAlign(CENTER, CENTER);
  text("Zavřít", bx + btnW / 2, closeY + 14);
  clientMenuZones.push({ x: bx, y: closeY, w: btnW, h: 28, action: "close" });
}

// --------------------------------------------------------
// Color picker
// --------------------------------------------------------
function drawColorPickerOverlay() {
  colorPickerZones = [];

  noStroke();
  fill(0, 0, 0, 80);
  rect(0, 0, width, height);

  let wBox = min(360, width - 40);
  let hBox = min(260, height - 40);
  let x = (width - wBox) / 2;
  let y = (height - hBox) / 2;

  stroke(OUTLINE);
  strokeWeight(OUTLINE_WEIGHT);
  fill(OUTLINE);
  rect(x, y, wBox, hBox, 30);

  noStroke();
  fill("#ffffff");
  textFont(fontBold);
  textSize(16);
  textAlign(CENTER, TOP);
  text("Vyber barvu klienta", x + wBox / 2, y + 18);

  textFont(fontLight);
  textSize(12);
  text("Klikni na některou z barev", x + wBox / 2, y + 40);

  let row1Y = y + 90;
  let row2Y = y + 150;
  let paddingX = 32;
  let usableW = wBox - paddingX * 2;
  let perRow = Math.ceil(CLIENT_COLORS.length / 2);
  let gap = usableW / (perRow - 1 || 1);
  let r = 18;

  for (let i = 0; i < CLIENT_COLORS.length; i++) {
    let row = i < perRow ? 0 : 1;
    let idx = row === 0 ? i : i - perRow;
    let cx = x + paddingX + idx * gap;
    let cy = row === 0 ? row1Y : row2Y;

    stroke("#ffffff");
    strokeWeight(2);
    fill(CLIENT_COLORS[i]);
    circle(cx, cy, r * 2);

    colorPickerZones.push({ type: "color", cx, cy, r, color: CLIENT_COLORS[i] });
  }

  let btnW = 110;
  let btnH = 28;
  let bx = x + wBox / 2 - btnW / 2;
  let by = y + hBox - 40;

  stroke("#ffffff");
  noFill();
  rect(bx, by, btnW, btnH, 14);

  noStroke();
  fill("#ffffff");
  textAlign(CENTER, CENTER);
  text("Zrušit", bx + btnW / 2, by + btnH / 2);

  colorPickerZones.push({ type: "close", x: bx, y: by, w: btnW, h: btnH });
}

// --------------------------------------------------------
// CLIENT DETAIL obrazovka
// --------------------------------------------------------
function drawClientDetailScreen() {
  let client = appData.clients[currentClientIndex];
  if (!client) return;

  let panelW = min(520, width * 0.95);
  let panelH = height - 60;
  let panelX = (width - panelW) / 2;
  let panelY = 30;

  stroke(OUTLINE);
  strokeWeight(OUTLINE_WEIGHT);
  fill("#ffffff");
  rect(panelX, panelY, panelW, panelH, 40);

  drawBackArrow();

  // titulek
  noStroke();
  fill(OUTLINE);
  textFont(fontBold);
  textSize(20);
  textAlign(CENTER, TOP);
  text(client.name || "Klient", panelX + panelW / 2, panelY + 20);

  // formulář
  let formTop = panelY + 70;
  let innerMargin = 24;
  let innerW = panelW - innerMargin * 2;
  let rowH = 34;

  stroke(OUTLINE);
  strokeWeight(OUTLINE_WEIGHT);
  noFill();

  let projW = innerW * 0.55;
  let dateW = innerW - projW - 10;
  let row1Y = formTop;

  rect(panelX + innerMargin, row1Y, projW, rowH, 18);
  rect(panelX + innerMargin + projW + 10, row1Y, dateW, rowH, 18);

  projectInput.position(panelX + innerMargin + 10, row1Y + 7);
  projectInput.size(projW - 20, rowH - 14);

  dateInput.position(panelX + innerMargin + projW + 20, row1Y + 7);
  dateInput.size(dateW - 30, rowH - 14);

  let row2Y = row1Y + rowH + 10;
  let hoursW = 90;
  let noteW = innerW - hoursW - 10 - 120;

  rect(panelX + innerMargin, row2Y, hoursW, rowH, 18);
  rect(panelX + innerMargin + hoursW + 10, row2Y, noteW, rowH, 18);

  hoursInput.position(panelX + innerMargin + 10, row2Y + 7);
  hoursInput.size(hoursW - 20, rowH - 14);

  noteInput.position(panelX + innerMargin + hoursW + 20, row2Y + 7);
  noteInput.size(noteW - 20, rowH - 14);

  // tlačítko "Přidat"
  let addX = panelX + innerMargin + hoursW + 10 + noteW + 10;
  let addW = 120;
  let addY = row2Y;

  stroke(OUTLINE);
  strokeWeight(OUTLINE_WEIGHT);
  fill(OUTLINE);
  rect(addX, addY, addW, rowH, 18);

  addButton.html("Přidat");
  addButton.position(addX, addY);
  addButton.size(addW, rowH);
  addButton.style("color", "#ffffff");
  addButton.style("text-align", "center");

  if (!dateInput.value()) setTodayAsDefaultDate();

  // filtr + export
  let filterY = row2Y + rowH + 14;
  let halfW = (innerW - 12) / 2;

  stroke(OUTLINE);
  strokeWeight(OUTLINE_WEIGHT);
  noFill();
  rect(panelX + innerMargin, filterY, halfW, rowH, 18);
  rect(panelX + innerMargin + halfW + 12, filterY, halfW, rowH, 18);

  monthSelect.position(panelX + innerMargin + 8, filterY + 7);
  monthSelect.size(halfW - 16, rowH - 14);

  yearSelect.position(panelX + innerMargin + halfW + 20, filterY + 7);
  yearSelect.size(halfW - 24, rowH - 14);

  let expW = 110;
  let expH = 30;
  let expX = panelX + panelW - innerMargin - expW;
  let expY = filterY + rowH + 10;

  stroke(OUTLINE);
  noFill();
  rect(expX, expY, expW, expH, 14);

  exportButton.position(expX + 20, expY + 6);
  exportButton.size(expW - 40, expH - 12);

  noStroke();
  fill(OUTLINE);
  textFont(fontLight);
  textSize(11);
  textAlign(LEFT, TOP);
  text(
    "Klikni na projekt pro rozbalení úkolů. Klik na úkol rozbalí celou poznámku.",
    panelX + innerMargin,
    expY + expH + 4
  );

  let listY = expY + expH + 24;
  let listH = panelY + panelH - listY - 16;
  let listX = panelX + innerMargin;
  let listW = innerW;

  stroke(OUTLINE);
  noFill();
  rect(listX, listY, listW, listH, 24);

  projectZones = [];
  detailClickZones = [];

  drawProjectSummaryForClient(client, listX + 10, listY + 10, listW - 20, listH - 20);
}

// --------------------------------------------------------
// Projekty + podúkoly
// --------------------------------------------------------
function drawProjectSummaryForClient(client, x, y, w, h) {
  let entries = client.entries || [];

  let mVal = monthSelect.value();
  let yVal = yearSelect.value();
  let filtered = entries.filter(e => {
    let okM = mVal === "all" || e.month === parseInt(mVal);
    let okY = yVal === "all" || e.year === parseInt(yVal);
    return okM && okY;
  });

  if (filtered.length === 0) {
    noStroke();
    fill(OUTLINE);
    textFont(fontLight);
    textSize(13);
    textAlign(LEFT, TOP);
    text("V tomto filtru zatím nemáš žádné záznamy.", x, y);
    return;
  }

  let summary = {};
  filtered.forEach(e => {
    if (!summary[e.project]) summary[e.project] = { total: 0, items: [] };
    summary[e.project].total += e.hours;
    summary[e.project].items.push({ entry: e, index: entries.indexOf(e) });
  });

  let cid = currentClientIndex.toString();
  if (!expandedProjects[cid]) expandedProjects[cid] = {};
  if (!expandedNotes[cid]) expandedNotes[cid] = {};

  let projects = Object.keys(summary).sort((a, b) => a.localeCompare(b, "cs"));

  let logicalY = y;
  projectZones = [];
  let zones = detailClickZones.slice();

  for (let pName of projects) {
    let data = summary[pName];
    let isExpanded = !!expandedProjects[cid][pName];

    let rowH = 32;
    let rowYLogical = logicalY;
    let rowY = rowYLogical - detailScrollOffset;

    if (rowY + rowH >= y && rowY <= y + h) {
      stroke(OUTLINE);
      strokeWeight(OUTLINE_WEIGHT);
      noFill();
      rect(x, rowY, w, rowH, 16);

      noStroke();
      fill(OUTLINE);
      textFont(fontBold);
      textSize(13);
      textAlign(LEFT, CENTER);
      text(pName, x + 16, rowY + rowH / 2);

      let totalStr = data.total.toFixed(2).replace(".", ",") + " h";
      textFont(fontLight);
      textAlign(RIGHT, CENTER);
      text(totalStr, x + w - 80, rowY + rowH / 2);

      let iconY = rowY + rowH / 2;
      let editX = x + w - 50;
      let delX = x + w - 24;
      drawPencilIcon(editX, iconY, 14);
      drawXIcon(delX, iconY, 12);

      projectZones.push({
        x,
        y: rowY,
        w: w - 70,
        h: rowH,
        projectName: pName,
        clientId: cid
      });

      zones.push({
        type: "projectEdit",
        projectName: pName,
        x: editX - 10,
        y: rowY,
        w: 20,
        h: rowH
      });
      zones.push({
        type: "projectDelete",
        projectName: pName,
        x: delX - 10,
        y: rowY,
        w: 20,
        h: rowH
      });
    }

    logicalY += rowH + 4;

    if (isExpanded) {
      let tasks = data.items.slice();
      tasks.sort((a, b) => {
        let ea = a.entry, eb = b.entry;
        if (ea.year !== eb.year) return eb.year - ea.year;
        if (ea.month !== eb.month) return eb.month - ea.month;
        return eb.day - ea.day;
      });

      for (let t of tasks) {
        let e = t.entry;
        let idx = t.index;
        let isNoteOpen = !!expandedNotes[cid][idx];

        let baseH = 26;
        let note = e.note && e.note.trim() ? e.note.trim() : "(bez poznámky)";
        let noteW = w - 200;

        textFont(fontLight);
        textSize(11);

        let lines = max(1, ceil(textWidth(note) / noteW));
        let subH = isNoteOpen ? baseH + (lines - 1) * 14 + 6 : baseH;

        let subYLogical = logicalY;
        let subY = subYLogical - detailScrollOffset;

        if (subY + subH >= y && subY <= y + h) {
          stroke(OUTLINE);
          strokeWeight(1.5);
          noFill();
          rect(x + 10, subY, w - 20, subH, 14);

          noStroke();
          fill(OUTLINE);
          textAlign(LEFT, TOP);

          let dateStr = `${String(e.day).padStart(2,"0")}.${String(e.month).padStart(2,"0")}.${e.year}`;
          text(dateStr, x + 18, subY + 4);

          let hStr = e.hours.toFixed(2).replace(".", ",") + " h";
          text(hStr, x + 100, subY + 4);

          let noteX = x + 170;

          if (isNoteOpen) {
            text(note, noteX, subY + 4, noteW, subH - 8);
          } else {
            let words = note.split(/\s+/);
            let preview = words.slice(0, 4).join(" ");
            if (words.length > 4) preview += "…";
            text(preview, noteX, subY + 4);
          }

          let editX2 = x + w - 56;
          let delX2 = x + w - 32;
          let iconY = subY + subH / 2;
          drawPencilIcon(editX2, iconY, 12);
          drawXIcon(delX2, iconY, 10);

          zones.push({
            type: "entryEdit",
            entryIndex: idx,
            x: editX2 - 10,
            y: subY,
            w: 20,
            h: subH
          });
          zones.push({
            type: "entryDelete",
            entryIndex: idx,
            x: delX2 - 10,
            y: subY,
            w: 20,
            h: subH
          });
          zones.push({
            type: "entryToggle",
            entryIndex: idx,
            x: x + 10,
            y: subY,
            w: w - 20 - 40,
            h: subH
          });
        }

        logicalY += subH + 3;
      }

      logicalY += 4;
    }
  }

  let contentH = logicalY - y;
  detailScrollMax = max(0, contentH - h);
  detailClickZones = zones;
}

// --------------------------------------------------------
// Přidání záznamu
// --------------------------------------------------------
function addEntryForCurrentClient() {
  let client = appData.clients[currentClientIndex];
  if (!client) return;

  let project = projectInput.value().trim();
  let dateStr = dateInput.value();
  let hoursStr = hoursInput.value().replace(",", ".").trim();
  let note = noteInput.value().trim();

  if (!project || !dateStr || !hoursStr) {
    alert("Vyplň název projektu, datum a počet hodin.");
    return;
  }

  let hours = parseFloat(hoursStr);
  if (isNaN(hours) || hours <= 0) {
    alert("Počet hodin musí být kladné číslo.");
    return;
  }

  let parts = dateStr.split("-");
  if (parts.length !== 3) {
    alert("Datum je ve špatném formátu.");
    return;
  }

  let year = parseInt(parts[0]);
  let month = parseInt(parts[1]);
  let day = parseInt(parts[2]);

  if (!client.entries) client.entries = [];
  client.entries.push({ project, year, month, day, hours, note });
  saveAppData();

  hoursInput.value("");
  noteInput.value("");
}

function setTodayAsDefaultDate() {
  let t = new Date();
  let yyyy = t.getFullYear();
  let mm = String(t.getMonth() + 1).padStart(2, "0");
  let dd = String(t.getDate()).padStart(2, "0");
  dateInput.value(`${yyyy}-${mm}-${dd}`);
}

// --------------------------------------------------------
// Přidání roku přes položku "Přidat rok…"
// --------------------------------------------------------
function handleYearSelectChange() {
  let val = yearSelect.value();
  if (val === "addYear") {
    let yearStr = prompt("Přidat rok (např. 2033):", "");
    if (yearStr) {
      let v = parseInt(yearStr);
      if (!isNaN(v)) {
        yearSelect.option(String(v), String(v));
        yearSelect.value(String(v));
        return;
      }
    }
    yearSelect.value("all");
  }
}

// --------------------------------------------------------
// Export – otevře HTML tabulku, uživatel dá "uložit jako PDF"
// --------------------------------------------------------
function exportCurrentView() {
  let client = appData.clients[currentClientIndex];
  if (!client) return;

  let mVal = monthSelect.value();
  let yVal = yearSelect.value();

  let entries = client.entries || [];
  let filtered = entries.filter(e => {
    let okM = mVal === "all" || e.month === parseInt(mVal);
    let okY = yVal === "all" || e.year === parseInt(yVal);
    return okM && okY;
  });

  if (filtered.length === 0) {
    alert("V tomto filtru nemáš žádné záznamy k exportu.");
    return;
  }

  filtered.sort((a, b) => {
    if (a.year !== b.year) return a.year - b.year;
    if (a.month !== b.month) return a.month - b.month;
    return a.day - b.day;
  });

  let title = client.name || "Klient";
  let period = "";
  if (yVal !== "all") {
    if (mVal !== "all") {
      period = `${monthNames[parseInt(mVal) - 1]} ${yVal}`;
    } else {
      period = `Rok ${yVal}`;
    }
  } else if (mVal !== "all") {
    period = monthNames[parseInt(mVal) - 1];
  } else {
    period = "Všechny záznamy";
  }

  let perProject = {};
  filtered.forEach(e => {
    if (!perProject[e.project]) perProject[e.project] = 0;
    perProject[e.project] += e.hours;
  });

  let html = `
<html>
<head>
<meta charset="utf-8">
<title>Výkaz – ${title}</title>
<style>
body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Inter", sans-serif; padding: 24px; }
h1 { font-size: 20px; margin-bottom: 4px; }
h2 { font-size: 14px; margin-top: 0; color:#555; }
table { border-collapse: collapse; width: 100%; margin-top: 16px; font-size: 12px; }
th, td { border: 1px solid #999; padding: 4px 6px; text-align: left; vertical-align: top; }
th { background: #eee; }
.summary-table { width: 60%; }
</style>
</head>
<body>
<h1>${title} – výkaz času</h1>
<h2>Období: ${period}</h2>
`;

  if (appData.nickname) {
    html += `<p>Uživatel: ${appData.nickname}</p>`;
  }

  html += `<h3>Souhrn hodin podle projektu</h3>
<table class="summary-table">
<tr><th>Projekt</th><th>Hodin celkem</th></tr>`;
  Object.keys(perProject).sort((a, b) => a.localeCompare(b, "cs")).forEach(p => {
    html += `<tr><td>${p}</td><td>${perProject[p].toFixed(2).replace(".", ",")}</td></tr>`;
  });
  html += `</table>`;

  html += `<h3>Detailní přehled</h3>
<table>
<tr>
<th>Datum</th>
<th>Projekt</th>
<th>Hodiny</th>
<th>Poznámka</th>
</tr>`;

  filtered.forEach(e => {
    let dateStr = `${String(e.day).padStart(2,"0")}.${String(e.month).padStart(2,"0")}.${e.year}`;
    let note = e.note && e.note.trim() ? e.note.trim() : "";
    html += `<tr>
<td>${dateStr}</td>
<td>${e.project}</td>
<td>${e.hours.toFixed(2).replace(".", ",")}</td>
<td>${note.replace(/\n/g,"<br>")}</td>
</tr>`;
  });

  html += `</table>
<script>
  window.onload = function(){ window.print(); };
</script>
</body></html>`;

  let win = window.open("", "_blank");
  win.document.open();
  win.document.write(html);
  win.document.close();
}

// --------------------------------------------------------
// Ikony
// --------------------------------------------------------
function drawGearIcon(cx, cy, size) {
  push();
  noFill();
  stroke(OUTLINE);
  strokeWeight(OUTLINE_WEIGHT);
  let r = size / 2;
  circle(cx, cy, size);
  for (let i = 0; i < 6; i++) {
    let a = (TWO_PI / 6) * i;
    let x1 = cx + cos(a) * (r - 4);
    let y1 = cy + sin(a) * (r - 4);
    let x2 = cx + cos(a) * (r + 2);
    let y2 = cy + sin(a) * (r + 2);
    line(x1, y1, x2, y2);
  }
  circle(cx, cy, size / 3);
  pop();
}

function drawPencilIcon(cx, cy, size) {
  push();
  noFill();
  stroke(OUTLINE);
  strokeWeight(2);
  let half = size / 2;
  line(cx - half, cy + half * 0.7, cx + half, cy - half * 0.7);
  pop();
}

function drawXIcon(cx, cy, size) {
  push();
  noFill();
  stroke(OUTLINE);
  strokeWeight(2);
  let half = size / 2;
  line(cx - half, cy - half, cx + half, cy + half);
  line(cx - half, cy + half, cx + half, cy - half);
  pop();
}

// šipka zpět
function drawBackArrow() {
  let r = 20;
  let cx = 20 + r;
  let cy = 20 + r;

  stroke(OUTLINE);
  strokeWeight(OUTLINE_WEIGHT);
  fill(OUTLINE);
  circle(cx, cy, r * 2);

  stroke("#ffffff");
  strokeWeight(2.5);
  noFill();
  let ax1 = cx + 4;
  let ay1 = cy - 6;
  let ax2 = cx - 4;
  let ay2 = cy;
  let ax3 = cx + 4;
  let ay3 = cy + 6;
  line(ax1, ay1, ax2, ay2);
  line(ax2, ay2, ax3, ay3);
}

// --------------------------------------------------------
// Kontrastní barva textu
// --------------------------------------------------------
function getContrastingTextColor(hex) {
  if (!hex) return OUTLINE;
  let c = hex.replace("#", "");
  if (c.length === 3) c = c[0]+c[0]+c[1]+c[1]+c[2]+c[2];
  let r = parseInt(c.substring(0,2),16);
  let g = parseInt(c.substring(2,4),16);
  let b = parseInt(c.substring(4,6),16);
  let lum = (0.299*r + 0.587*g + 0.114*b)/255;
  return lum > 0.6 ? "#191919" : "#FFFFFF";
}

// --------------------------------------------------------
// Mouse & scroll
// --------------------------------------------------------
function mousePressed() {
  if (appScreen === "clients") {
    handleMouseClients();
  } else if (appScreen === "clientDetail") {
    handleMouseClientDetail();
  }
}

function mouseWheel(event) {
  if (appScreen === "clientDetail") {
    detailScrollOffset += event.delta;
    detailScrollOffset = constrain(detailScrollOffset, 0, detailScrollMax);
    return false;
  }
  if (appScreen === "clients") {
    clientsScrollOffset += event.delta;
    clientsScrollOffset = constrain(clientsScrollOffset, 0, clientsScrollMax);
    return false;
  }
}

function touchMoved() {
  if (appScreen === "clientDetail") {
    detailScrollOffset -= movedY;
    detailScrollOffset = constrain(detailScrollOffset, 0, detailScrollMax);
  } else if (appScreen === "clients") {
    clientsScrollOffset -= movedY;
    clientsScrollOffset = constrain(clientsScrollOffset, 0, clientsScrollMax);
  }
  return false;
}

// CLIENTS kliky
function handleMouseClients() {
  if (colorPickerActive) {
    for (let z of colorPickerZones) {
      if (z.type === "close" && hitRect(z, mouseX, mouseY)) {
        colorPickerActive = false;
        colorPickerClientIndex = null;
        return;
      }
      if (z.type === "color") {
        let d = dist(mouseX, mouseY, z.cx, z.cy);
        if (d <= z.r) {
          let c = appData.clients[colorPickerClientIndex];
          if (c) {
            c.color = z.color;
            c.textColor = getContrastingTextColor(z.color);
            saveAppData();
          }
          colorPickerActive = false;
          colorPickerClientIndex = null;
          return;
        }
      }
    }
    colorPickerActive = false;
    colorPickerClientIndex = null;
    return;
  }

  if (clientMenuIndex !== null) {
    for (let z of clientMenuZones) {
      if (hitRect(z, mouseX, mouseY)) {
        handleClientMenuAction(z.action);
        return;
      }
    }
    clientMenuIndex = null;
    return;
  }

  for (let g of clientGearZones) {
    if (hitRect(g, mouseX, mouseY)) {
      clientMenuIndex = g.index;
      return;
    }
  }

  for (let z of clientCardZones) {
    if (hitRect(z, mouseX, mouseY)) {
      if (z.index === "add") {
        addNewClient();
      } else {
        currentClientIndex = z.index;
        showClientDetailUI();
      }
      return;
    }
  }
}

function handleClientMenuAction(action) {
  let clients = appData.clients;
  let i = clientMenuIndex;
  let c = clients[i];
  if (!c) {
    clientMenuIndex = null;
    return;
  }

  if (action === "rename") {
    let nn = prompt("Nový název klienta:", c.name || "");
    if (nn && nn.trim()) {
      c.name = nn.trim();
      saveAppData();
    }
  } else if (action === "color") {
    colorPickerActive = true;
    colorPickerClientIndex = i;
  } else if (action === "up") {
    if (i > 0) {
      let tmp = clients[i-1]; clients[i-1] = clients[i]; clients[i] = tmp;
      saveAppData();
    }
  } else if (action === "down") {
    if (i < clients.length - 1) {
      let tmp = clients[i+1]; clients[i+1] = clients[i]; clients[i] = tmp;
      saveAppData();
    }
  } else if (action === "delete") {
    if (confirm("Opravdu smazat tohoto klienta včetně všech záznamů?")) {
      clients.splice(i,1);
      saveAppData();
    }
  }
  clientMenuIndex = null;
}

function addNewClient() {
  let name = prompt("Název nového klienta:", "Nový klient");
  if (!name || !name.trim()) return;
  let idx = appData.clients.length;
  let col = CLIENT_COLORS[idx % CLIENT_COLORS.length];
  appData.clients.push({
    name: name.trim(),
    color: col,
    textColor: getContrastingTextColor(col),
    entries: []
  });
  saveAppData();
}

// DETAIL kliky
function handleMouseClientDetail() {
  let r = 20;
  let cx = 20 + r;
  let cy = 20 + r;
  if (dist(mouseX, mouseY, cx, cy) <= r) {
    showClientsUI();
    return;
  }

  let cid = currentClientIndex.toString();
  let client = appData.clients[currentClientIndex];
  if (!client) return;

  for (let z of projectZones) {
    if (hitRect(z, mouseX, mouseY)) {
      if (!expandedProjects[cid]) expandedProjects[cid] = {};
      expandedProjects[cid][z.projectName] = !expandedProjects[cid][z.projectName];
      return;
    }
  }

  for (let z of detailClickZones) {
    if (!hitRect(z, mouseX, mouseY)) continue;

    if (z.type === "projectEdit") {
      let old = z.projectName;
      let nn = prompt("Nový název projektu:", old);
      if (nn && nn.trim()) {
        let newName = nn.trim();
        client.entries.forEach(e => { if (e.project === old) e.project = newName; });
        saveAppData();
      }
      return;
    }

    if (z.type === "projectDelete") {
      if (confirm("Smazat celý projekt včetně všech podúkolů?")) {
        client.entries = client.entries.filter(e => e.project !== z.projectName);
        saveAppData();
      }
      return;
    }

    if (z.type === "entryEdit") {
      let e = client.entries[z.entryIndex];
      if (!e) return;
      let newDate = prompt(
        "Datum (YYYY-MM-DD):",
        `${e.year}-${String(e.month).padStart(2,"0")}-${String(e.day).padStart(2,"0")}`
      );
      if (newDate) {
        let parts = newDate.split("-");
        if (parts.length === 3) {
          e.year = parseInt(parts[0]);
          e.month = parseInt(parts[1]);
          e.day = parseInt(parts[2]);
        }
      }
      let newH = prompt("Hodiny:", String(e.hours));
      if (newH !== null) {
        let val = parseFloat(newH.replace(",", "."));
        if (!isNaN(val) && val > 0) e.hours = val;
      }
      let newNote = prompt("Poznámka:", e.note || "");
      if (newNote !== null) e.note = newNote;
      saveAppData();
      return;
    }

    if (z.type === "entryDelete") {
      if (confirm("Smazat tento podúkol?")) {
        client.entries.splice(z.entryIndex, 1);
        saveAppData();
      }
      return;
    }

    if (z.type === "entryToggle") {
      if (!expandedNotes[cid]) expandedNotes[cid] = {};
      expandedNotes[cid][z.entryIndex] = !expandedNotes[cid][z.entryIndex];
      return;
    }
  }
}

// --------------------------------------------------------
// Helper
// --------------------------------------------------------
function hitRect(z, mx, my) {
  return mx >= z.x && mx <= z.x + z.w && my >= z.y && my <= z.y + z.h;
}
