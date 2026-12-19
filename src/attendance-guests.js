(function () {
  const h = React.createElement;
  const attendanceStatuses = ["prezent", "absent", "\u00eenvoit", "accidentat"];
  const trainingModes = [
    ["grupa", "Grupa"],
    ["mixt", "Al doilea antrenament"],
    ["individual", "Individual"]
  ];

  function getGroups(athletes) {
    return [...new Set(athletes.map((athlete) => athlete.group).filter(Boolean))].sort((first, second) =>
      String(first).localeCompare(String(second), "ro", { numeric: true })
    );
  }

  function athleteName(athlete) {
    return `${athlete.lastName || ""} ${athlete.firstName || ""}`.replace(/\s+/g, " ").trim();
  }

  function compareAthletes(first, second) {
    return athleteName(first).localeCompare(athleteName(second), "ro");
  }

  function Field({ label, children }) {
    return h("label", { className: "field" }, h("span", null, label), children);
  }

  function formatDate(value) {
    if (!value) return "-";

    return new Date(value + "T00:00:00").toLocaleDateString("ro-RO", {
      day: "2-digit",
      month: "long",
      year: "numeric"
    });
  }

  function formatMonth(value) {
    if (!value) return "Fara data";

    const label = new Date(`${value}-01T00:00:00`).toLocaleDateString("ro-RO", {
      month: "long",
      year: "numeric"
    });

    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  function countStatuses(attendance) {
    return Object.values(attendance || {}).reduce(
      (counts, status) => {
        if (status === "prezent") counts.present += 1;
        if (status === "absent") counts.absent += 1;
        if (status === "\u00eenvoit") counts.excused += 1;
        if (status === "accidentat") counts.injured += 1;
        return counts;
      },
      { present: 0, absent: 0, excused: 0, injured: 0 }
    );
  }

  function attendanceSignature(attendance, mode) {
    return Object.keys(attendance || {})
      .sort()
      .map((athleteId) => `${athleteId}:${attendance[athleteId] || ""}`)
      .join("|");
  }

  function listSignature(values) {
    return [...(values || [])]
      .sort((first, second) => String(first).localeCompare(String(second), "ro", { numeric: true }))
      .join("|");
  }

  function EmptyState({ title, text }) {
    return h("div", { className: "empty-state" }, h("strong", null, title), h("p", null, text));
  }

  function trainingRecordType(mode) {
    if (mode === "individual") return "individual";
    if (mode === "mixt") return "mixt";
    return "grupa";
  }

  function createTrainingId() {
    return `tr-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function savedTrainingType(training) {
    return training?.type || "grupa";
  }

  function trainingHasGuests(training, athletes) {
    if (savedTrainingType(training) !== "grupa") return false;
    // New group sessions keep their identity when individual guests join.
    // Legacy group-with-guests records retain their existing mixed-session routing.
    if (Array.isArray(training.guestAthleteIds)) return false;

    return Object.keys(training.attendance || {}).some((athleteId) => {
      const athlete = athletes.find((item) => item.id === athleteId);
      return athlete && athlete.group !== training.group;
    });
  }

  function displayTrainingType(training, athletes) {
    if (savedTrainingType(training) === "individual") return "Individual";
    if (savedTrainingType(training) === "mixt" || trainingHasGuests(training, athletes)) return "Mixt";
    return "Grupa";
  }

  function trainingGroups(training, athletes) {
    const savedGroups = Array.isArray(training?.groups) ? training.groups.filter(Boolean) : [];

    if (savedGroups.length) {
      return getGroups(savedGroups.map((group) => ({ group })));
    }

    const attendanceIds = new Set(Object.keys(training?.attendance || {}));
    return getGroups(athletes.filter((athlete) => attendanceIds.has(athlete.id)));
  }

  function displayTrainingLabel(training, athletes) {
    const type = displayTrainingType(training, athletes);

    if (type === "Grupa") return `Grupa ${training.group || "-"}` + (training.guestAthleteIds?.length ? ` + ${training.guestAthleteIds.length} din alte grupe` : "");
    if (type === "Individual") return "Individual";

    const mixedGroups = trainingGroups(training, athletes);
    return mixedGroups.length ? `Antrenament separat — ${mixedGroups.join(" + ")}` : "Antrenament separat";
  }

  function findTraining(trainings, date, mode, group, athletes, editingTrainingId) {
    const recordType = trainingRecordType(mode);

    if (recordType === "individual") {
      return trainings.find(
        (training) =>
          training.date === date &&
          savedTrainingType(training) === "individual" &&
          (training.group === "Individual" || !training.group)
      );
    }

    if (recordType === "mixt") {
      if (!editingTrainingId) return null;

      return (
        trainings.find(
          (training) =>
            training.id === editingTrainingId &&
            training.date === date &&
            (savedTrainingType(training) === "mixt" || trainingHasGuests(training, athletes))
        ) || null
      );
    }

    return trainings.find(
      (training) =>
        training.date === date &&
        savedTrainingType(training) === "grupa" &&
        !trainingHasGuests(training, athletes) &&
        training.group === group
    );
  }

  function AttendanceView({ athletes, trainings, onSaveTraining, onDeleteTraining, onDirtyChange = () => {} }) {
    const groups = getGroups(athletes);
    const [date, setDate] = React.useState(new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Bucharest"}));
    const [mode, setMode] = React.useState("grupa");
    const [group, setGroup] = React.useState(groups[0] || "");
    const [screen, setScreen] = React.useState("marcare");
    const [openHistoryMonth, setOpenHistoryMonth] = React.useState(null);
    const [selectedMixedGroups, setSelectedMixedGroups] = React.useState([]);
    const [baselineMixedGroups, setBaselineMixedGroups] = React.useState([]);
    const [editingTrainingId, setEditingTrainingId] = React.useState("");
    const [singleCorrection, setSingleCorrection] = React.useState(false);
    const [correctionAthleteId, setCorrectionAthleteId] = React.useState("");
    const [selectedAthleteIds, setSelectedAthleteIds] = React.useState([]);
    const [attendance, setAttendance] = React.useState({});
    const [baselineAttendance, setBaselineAttendance] = React.useState({});
    const [savedNotice, setSavedNotice] = React.useState(false);
    const [noTrainingOpen, setNoTrainingOpen] = React.useState(false);
    const [guestPickerOpen, setGuestPickerOpen] = React.useState(false);
    const [guestQuery, setGuestQuery] = React.useState("");
    const activeAthletes = athletes.filter((athlete) => athlete.active !== false).sort(compareAthletes);
    const groupAthletes = activeAthletes.filter((athlete) => athlete.group === group);
    const selectedTraining = findTraining(trainings, date, mode, group, activeAthletes, editingTrainingId);
    const attendanceIds = new Set(Object.keys(attendance));
    const shownAthletes =
      mode === "grupa"
        ? activeAthletes.filter((athlete) => athlete.group === group || attendanceIds.has(athlete.id))
        : activeAthletes.filter((athlete) => attendanceIds.has(athlete.id));
    const correctionAthletes = selectedTraining
      ? activeAthletes.filter((athlete) => attendanceStatuses.includes(selectedTraining.attendance?.[athlete.id]))
      : [];
    const displayedAthletes = singleCorrection
      ? shownAthletes.filter((athlete) => athlete.id === correctionAthleteId)
      : shownAthletes;
    const shownIds = new Set(shownAthletes.map((athlete) => athlete.id));
    const canPickAthletes = mode === "individual";
    const availableAthletes = activeAthletes.filter((athlete) => !shownIds.has(athlete.id));
    const normalizeSearch = (text) => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const guestResults = guestQuery.trim()
      ? availableAthletes.filter((athlete) => normalizeSearch(athleteName(athlete)).includes(normalizeSearch(guestQuery)))
      : [];
    const selectedAvailableIds = selectedAthleteIds.filter((athleteId) =>
      availableAthletes.some((athlete) => athlete.id === athleteId)
    );
    const counts = countStatuses(attendance);
    const markedCount = shownAthletes.filter((athlete) => attendanceStatuses.includes(attendance[athlete.id])).length;
    const unmarkedCount = Math.max(shownAthletes.length - markedCount, 0);
    const draftDirty =
      attendanceSignature(attendance, mode) !== attendanceSignature(baselineAttendance, mode) ||
      (mode === "mixt" && listSignature(selectedMixedGroups) !== listSignature(baselineMixedGroups));
    const historyRows = [...trainings]
      .filter((training) => training.type === "no-training" || Object.keys(training.attendance || {}).length > 0)
      .sort((first, second) => {
        const byDate = String(second.date || "").localeCompare(String(first.date || ""));
        if (byDate !== 0) return byDate;
        return String(first.group || "").localeCompare(String(second.group || ""), "ro");
      });
    const today = new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Bucharest"});
    const todayRows = historyRows.filter((training) => training.date === today && training.type !== "no-training");
    const historyMonths = historyRows.reduce((months, training) => {
      const monthKey = String(training.date || "").slice(0, 7) || "fara-data";
      const currentMonth = months.find((month) => month.key === monthKey);

      if (currentMonth) {
        currentMonth.rows.push(training);
      } else {
        months.push({
          key: monthKey,
          label: monthKey === "fara-data" ? "Fara data" : formatMonth(monthKey),
          rows: [training]
        });
      }

      return months;
    }, []);
    const activeHistoryMonth = openHistoryMonth === null ? historyMonths[0]?.key || "" : openHistoryMonth;

    React.useEffect(() => {
      const savedAttendance = selectedTraining?.attendance || {};
      const next = {};

      Object.keys(savedAttendance).forEach((athleteId) => {
        if (activeAthletes.some((athlete) => athlete.id === athleteId)) {
          next[athleteId] = savedAttendance[athleteId];
        }
      });

      setAttendance(next);
      setBaselineAttendance(next);
      const nextMixedGroups = mode === "mixt" && selectedTraining ? trainingGroups(selectedTraining, activeAthletes) : [];
      setSelectedMixedGroups(nextMixedGroups);
      setBaselineMixedGroups(nextMixedGroups);
      setSelectedAthleteIds([]);
      setGuestQuery("");
      setGuestPickerOpen(false);
      setSavedNotice(false);
    }, [date, group, mode, editingTrainingId, selectedTraining?.id, athletes.length]);

    React.useEffect(() => {
      onDirtyChange(draftDirty);

      if (!draftDirty) return undefined;

      function warnBeforeUnload(event) {
        event.preventDefault();
        event.returnValue = "";
      }

      window.addEventListener("beforeunload", warnBeforeUnload);
      return () => window.removeEventListener("beforeunload", warnBeforeUnload);
    }, [draftDirty, onDirtyChange]);

    React.useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

    function confirmDiscardDraft() {
      if (!draftDirty) return true;

      const ok = confirm("Ai modificari nesalvate la prezenta. Sigur vrei sa pleci fara sa le salvezi?");
      if (!ok) return false;

      setAttendance({ ...baselineAttendance });
      setSelectedMixedGroups([...baselineMixedGroups]);
      setSelectedAthleteIds([]);
      setSavedNotice(false);
      return true;
    }

    function changeDate(nextDate) {
      if (nextDate === date || !confirmDiscardDraft()) return;
      setSingleCorrection(false);
      setCorrectionAthleteId("");
      setEditingTrainingId("");
      setDate(nextDate);
    }

    function changeMode(nextMode) {
      if (nextMode === mode || !confirmDiscardDraft()) return;
      setSingleCorrection(false);
      setCorrectionAthleteId("");
      setEditingTrainingId("");
      setMode(nextMode);
    }

    function changeGroup(nextGroup) {
      if (nextGroup === group || !confirmDiscardDraft()) return;
      setSingleCorrection(false);
      setCorrectionAthleteId("");
      setEditingTrainingId("");
      setGroup(nextGroup);
    }

    function changeScreen(nextScreen) {
      if (nextScreen === screen) return;
      if (screen === "marcare" && !confirmDiscardDraft()) return;
      setScreen(nextScreen);
    }

    function updateAttendance(athleteId, status) {
      setAttendance((current) => ({
        ...current,
        [athleteId]: current[athleteId] === status ? "" : status
      }));
      setSavedNotice(false);
    }

    function markAllPresent() {
      if (!shownAthletes.length) return;
      const next = { ...attendance };
      shownAthletes.forEach((athlete) => {
        next[athlete.id] = "prezent";
      });
      setAttendance(next);
      setSavedNotice(false);
    }

    function clearAllMarks() {
      const next = { ...attendance };
      shownAthletes.forEach((athlete) => {
        next[athlete.id] = "";
      });
      setAttendance(next);
      setSavedNotice(false);
    }

    async function saveTraining() {
      if (!shownAthletes.length || unmarkedCount > 0) return;
      if (!date) return alert("Alege data antrenamentului.");
      const localDay=new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Bucharest"});
      if (date!==localDay && !confirm("Salvezi prezența pentru "+formatDate(date)+"? Aceasta nu este data de azi.")) return;

      const cleanedAttendance = Object.fromEntries(
        Object.entries(attendance).filter(([, status]) => attendanceStatuses.includes(status))
      );

      const nextTraining = {
        id: selectedTraining?.id || createTrainingId(),
        date,
        group: mode === "individual" ? "Individual" : mode === "mixt" ? "Mixt" : group,
        type: trainingRecordType(mode),
        attendance: {
          ...Object.fromEntries(Object.entries(selectedTraining?.attendance||{}).filter(([id])=>!activeAthletes.some(a=>a.id===id))),
          ...cleanedAttendance
        }
      };

      if (mode === "mixt") {
        nextTraining.groups = [...selectedMixedGroups];
      }
      if (mode === "grupa") {
        nextTraining.guestAthleteIds = shownAthletes.filter((athlete) => athlete.group !== group).map((athlete) => athlete.id);
      }

      if (trainings.some((record) => record.type === "no-training" && window.CSHeartNoTraining.conflicts([nextTraining], record, athletes))) {
        alert("Există un marcaj fără antrenament pentru această zi și aceste grupe. Verifică istoricul și elimină marcajul dacă antrenamentul s-a ținut.");
        return;
      }
      setSavedNotice(false);
      if (!await onSaveTraining(nextTraining)) return;
      setAttendance(cleanedAttendance);
      setBaselineAttendance(cleanedAttendance);
      setBaselineMixedGroups([...selectedMixedGroups]);
      setEditingTrainingId(nextTraining.id);
      setSavedNotice(true);
    }

    async function saveSingleCorrection() {
      if (!selectedTraining || !correctionAthleteId) return;

      const status = attendance[correctionAthleteId];
      if (!attendanceStatuses.includes(status)) return;

      const nextAttendance = {
        ...(selectedTraining.attendance || {}),
        [correctionAthleteId]: status
      };
      const nextTraining = { ...selectedTraining, attendance: nextAttendance };

      setSavedNotice(false);
      if (!await onSaveTraining(nextTraining)) return;
      setAttendance(nextAttendance);
      setBaselineAttendance(nextAttendance);
      setSavedNotice(true);
    }

    function startNewMixedTraining() {
      if (mode !== "mixt" || !confirmDiscardDraft()) return;
      setSingleCorrection(false);
      setCorrectionAthleteId("");
      setEditingTrainingId("");
      setAttendance({});
      setBaselineAttendance({});
      setSelectedMixedGroups([]);
      setBaselineMixedGroups([]);
      setSelectedAthleteIds([]);
      setSavedNotice(false);
    }

    function toggleMixedGroup(groupName) {
      const isSelected = selectedMixedGroups.includes(groupName);
      const athleteIds = activeAthletes.filter((athlete) => athlete.group === groupName).map((athlete) => athlete.id);

      if (isSelected) {
        const hasMarkedAthletes = athleteIds.some((athleteId) => attendanceStatuses.includes(attendance[athleteId]));
        if (hasMarkedAthletes) {
          const ok = confirm(`Grupa ${groupName} are deja marcaje. O scoti din acest antrenament mixt?`);
          if (!ok) return;
        }

        const nextAttendance = { ...attendance };
        athleteIds.forEach((athleteId) => delete nextAttendance[athleteId]);
        setAttendance(nextAttendance);
        setSelectedMixedGroups((current) => current.filter((item) => item !== groupName));
      } else {
        const nextAttendance = { ...attendance };
        athleteIds.forEach((athleteId) => {
          nextAttendance[athleteId] = nextAttendance[athleteId] || "";
        });
        setAttendance(nextAttendance);
        setSelectedMixedGroups((current) =>
          [...current, groupName].sort((first, second) => String(first).localeCompare(String(second), "ro", { numeric: true }))
        );
      }

      setSelectedAthleteIds([]);
      setSavedNotice(false);
    }

    function toggleSelectedAthlete(athleteId) {
      setSelectedAthleteIds((current) =>
        current.includes(athleteId) ? current.filter((id) => id !== athleteId) : [...current, athleteId]
      );
    }

    function selectAllAvailable() {
      setSelectedAthleteIds(availableAthletes.map((athlete) => athlete.id));
    }

    function clearSelectedAthletes() {
      setSelectedAthleteIds([]);
    }

    function addSelectedAthletes() {
      if (!selectedAvailableIds.length) return;

      const nextAttendance = { ...attendance };
      selectedAvailableIds.forEach((athleteId) => {
        nextAttendance[athleteId] = nextAttendance[athleteId] || "";
      });
      setAttendance(nextAttendance);
      setSelectedAthleteIds([]);
      setSavedNotice(false);
    }

    function removeAthlete(athleteId) {
      const nextAttendance = { ...attendance };
      delete nextAttendance[athleteId];
      setAttendance(nextAttendance);
      setSavedNotice(false);
    }

    function openHistory(training) {
      const type = displayTrainingType(training, activeAthletes);

      setSingleCorrection(false);
      setCorrectionAthleteId("");
      setEditingTrainingId(training.id || "");
      setDate(training.date);
      setScreen("marcare");
      window.setTimeout(() => document.querySelector(".attendance-v2")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);

      if (type === "Individual") {
        setMode("individual");
        return;
      }

      if (type === "Mixt") {
        setMode("mixt");
        return;
      }

      setMode("grupa");
      setGroup(training.group || groups[0] || "");
    }

    function openSingleCorrection(training) {
      const type = displayTrainingType(training, activeAthletes);
      const firstAthlete = activeAthletes.find((athlete) => attendanceStatuses.includes(training.attendance?.[athlete.id]));

      setSingleCorrection(true);
      setCorrectionAthleteId(firstAthlete?.id || "");
      setEditingTrainingId(training.id || "");
      setDate(training.date);
      setScreen("marcare");

      if (type === "Individual") setMode("individual");
      else if (type === "Mixt") setMode("mixt");
      else {
        setMode("grupa");
        setGroup(training.group || groups[0] || "");
      }

      window.setTimeout(() => document.querySelector(".attendance-v2")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    }

    async function deleteHistory(training) {
      if (!onDeleteTraining) return;

      const ok = confirm("Stergi aceasta prezenta/antrenament?");
      if (!ok) return;
      if (!await onDeleteTraining(training)) return;
      if (training.id && training.id === editingTrainingId) {
        setEditingTrainingId("");
      }
    }

    return h(
      "section",
      { className: "stack attendance-v2" },
      h(
        "div",
        { className: "attendance-v2-hero" },
        h(
          "div",
          { className: "attendance-v2-hero-copy" },
          h("p", { className: "eyebrow" }, "Prezenta"),
          h("h2", null, screen === "marcare" ? (singleCorrection ? "Corecteaza un sportiv" : "Antrenamentul de azi") : "Istoric antrenamente"),
          h(
            "p",
            null,
            screen === "marcare"
              ? singleCorrection
                ? "Modifica doar copilul ales. Prezentele celorlalti sportivi raman neschimbate."
                : "La un antrenament nou verifici intreaga lista. Pentru un copil sosit mai tarziu foloseste Corecteaza un sportiv."
              : "Vezi antrenamentele salvate si corecteaza rapid un singur sportiv sau intreaga lista."
          )
        ),
        h(
          "div",
          { className: "attendance-v2-tabs", "aria-label": "Mod prezenta" },
          h(
            "button",
            {
              type: "button",
              className: screen === "marcare" ? "selected" : "",
              "aria-pressed": screen === "marcare",
              onClick: () => changeScreen("marcare")
            },
            "Marcheaza prezenta"
          ),
          h(
            "button",
            {
              type: "button",
              className: screen === "istoric" ? "selected" : "",
              "aria-pressed": screen === "istoric",
              onClick: () => changeScreen("istoric")
            },
            "Istoric",
            h("span", null, historyRows.length)
          )
        )
      ),
      h("button", { type: "button", onClick: () => { if (confirmDiscardDraft()) setNoTrainingOpen(true); } }, "Nu s-a ținut antrenamentul"),
      noTrainingOpen && h(window.CSHeartNoTraining.Form, { athletes, trainings, date, onSave: async (record) => { if(await onSaveTraining(record)){ setScreen("istoric"); setOpenHistoryMonth(record.date.slice(0, 7)); } }, onClose: () => setNoTrainingOpen(false) }),
      screen === "marcare" && !noTrainingOpen &&
        h(
          React.Fragment,
          null,
          !singleCorrection &&
            todayRows.length > 0 &&
            h(
              "section",
              { className: "panel attendance-v2-today" },
              h(
                "div",
                { className: "attendance-v2-today-head" },
                h("div", null, h("strong", null, "Prezente salvate astazi"), h("p", null, "A sosit un copil mai tarziu? Corecteaza numai statusul lui.")),
                h("span", null, `${todayRows.length} ${todayRows.length === 1 ? "antrenament" : "antrenamente"}`)
              ),
              h(
                "div",
                { className: "attendance-v2-today-list" },
                todayRows.map((training) => {
                  const todayCounts = countStatuses(training.attendance);
                  return h(
                    "article",
                    { key: `today-${training.id || training.group}`, className: "attendance-v2-today-card" },
                    h("div", null, h("strong", null, displayTrainingLabel(training, activeAthletes)), h("small", null, `${todayCounts.present} prezenti / ${todayCounts.absent} absenti`)),
                    h(
                      "div",
                      { className: "row-actions" },
                      h("button", { type: "button", className: "primary", onClick: () => openSingleCorrection(training) }, "Corecteaza un sportiv"),
                      h("button", { type: "button", onClick: () => openHistory(training) }, "Editeaza lista")
                    )
                  );
                })
              )
            ),
          singleCorrection && selectedTraining &&
            h(
              "div",
              { className: "panel attendance-v2-correction" },
              h(
                "div",
                null,
                h("strong", null, `${formatDate(selectedTraining.date)} - ${displayTrainingLabel(selectedTraining, activeAthletes)}`),
                h("p", null, "Alege copilul si schimba numai statusul lui. Restul prezentei nu va fi atins.")
              ),
              h(
                Field,
                { label: "Sportivul corectat" },
                h(
                  "select",
                  { value: correctionAthleteId, onChange: (event) => { setCorrectionAthleteId(event.target.value); setSavedNotice(false); } },
                  correctionAthletes.map((athlete) => h("option", { key: athlete.id, value: athlete.id }, `${athleteName(athlete)} - ${athlete.group || "Fara grupa"}`))
                )
              ),
              h("button", { type: "button", onClick: () => openHistory(selectedTraining) }, "Editeaza toata lista")
            ),
          !singleCorrection && h(
            "div",
            { className: "panel compact-grid attendance-v2-controls" },
            h(Field, { label: "Data antrenamentului" }, h("input", { type: "date", value: date, onChange: (event) => changeDate(event.target.value) })),
            h(
              Field,
              { label: "Tip antrenament" },
              h(
                "select",
                { value: mode, onChange: (event) => changeMode(event.target.value) },
                trainingModes.map(([value, label]) => h("option", { key: value, value }, label))
              )
            ),
            mode === "grupa" &&
              h(
                Field,
                { label: "Grupa" },
                h(
                  "select",
                  { value: group, onChange: (event) => changeGroup(event.target.value) },
                  groups.map((item) => h("option", { key: item, value: item }, item))
                )
              )
          ),
          !singleCorrection && mode === "mixt" &&
            h(
              "div",
              { className: "panel attendance-v2-mixed-groups" },
              h(
                "div",
                { className: "attendance-v2-mixed-groups-copy" },
                h("strong", null, "Ce grupă sau grupe participă?"),
                h("p", null, "Pentru al doilea antrenament din aceeași zi, alege din nou aceeași grupă. Poți alege și mai multe grupe împreună. Fiecare antrenament nou se salvează separat.")
              ),
              h(
                "div",
                { className: "attendance-v2-mixed-session" },
                h(
                  "div",
                  null,
                  h("strong", null, selectedTraining ? "Editezi un antrenament existent" : "Antrenament nou — salvare separată"),
                  h(
                    "small",
                    null,
                    selectedTraining
                      ? "Aici modifici prezența deja salvată. Pentru încă un antrenament în aceeași zi, apasă + Alt antrenament."
                      : "Aceasta prezenta se va salva separat de celelalte antrenamente ale zilei."
                  )
                ),
                selectedTraining &&
                  h(
                    "button",
                    { type: "button", onClick: startNewMixedTraining },
                    "+ Alt antrenament"
                  )
              ),
              h(
                "div",
                { className: "attendance-v2-mixed-group-buttons", "aria-label": "Grupe participante" },
                groups.map((item) => {
                  const isSelected = selectedMixedGroups.includes(item);

                  return h(
                    "button",
                    {
                      key: item,
                      type: "button",
                      className: isSelected ? "selected" : "",
                      "aria-pressed": isSelected,
                      onClick: () => toggleMixedGroup(item)
                    },
                    item,
                    h("span", null, activeAthletes.filter((athlete) => athlete.group === item).length)
                  );
                })
              ),
              h(
                "small",
                { className: selectedMixedGroups.length ? "attendance-v2-mixed-selection ready" : "attendance-v2-mixed-selection" },
                selectedMixedGroups.length
                  ? `Grupe selectate: ${selectedMixedGroups.join(" + ")}`
                  : "Nu ai selectat inca nicio grupa."
              )
            ),
          !singleCorrection && mode !== "individual" && h("div", { className: "panel stack" },
            h("button", { type: "button", "aria-expanded": guestPickerOpen, onClick: () => setGuestPickerOpen(value => !value) }, "+ Sportivi din alte grupe"),
            guestPickerOpen && h("div", { className: "stack" },
              h("p", null, "Caută copilul după nume și adaugă-l numai la această ședință. Grupa lui nu se schimbă; prezența o marchezi separat."),
              h("input", { type: "search", "aria-label": "Caută sportiv din altă grupă", placeholder: "Numele sportivului…", value: guestQuery, onChange: event => setGuestQuery(event.target.value) }),
              guestQuery.trim() && (guestResults.length
                ? h("ul", { className: "clean-list", style: { maxHeight: "240px", overflow: "auto" } }, guestResults.map(athlete => h("li", { key: athlete.id },
                    h("span", null, h("strong", null, athleteName(athlete)), h("small", null, athlete.group || "Fără grupă")),
                    h("button", { type: "button", "aria-label": "Adaugă " + athleteName(athlete), onClick: () => { setAttendance(current => ({ ...current, [athlete.id]: "" })); setSavedNotice(false); setGuestQuery(""); } }, "Adaugă")
                  )))
                : h("p", null, "Niciun sportiv disponibil cu acest nume. Cei deja incluși nu mai apar în căutare."))
            )
          ),
          !singleCorrection && h(
            "div",
            { className: "attendance-v2-summary" },
            h("article", { className: "present" }, h("span", null, "Prezenti"), h("strong", null, counts.present)),
            h("article", { className: "absent" }, h("span", null, "Absenti"), h("strong", null, counts.absent)),
            h("article", { className: "excused" }, h("span", null, "Invoiti"), h("strong", null, counts.excused)),
            h("article", { className: "injured" }, h("span", null, "Accidentati"), h("strong", null, counts.injured)),
            h("article", { className: unmarkedCount ? "unmarked attention" : "unmarked" }, h("span", null, "Nemarcati"), h("strong", null, unmarkedCount))
          ),
          !singleCorrection && h(
            "div",
            { className: "panel attendance-v2-bulk" },
            h(
              "div",
              null,
              h("strong", null, "Scurtaturi optionale"),
              h("p", null, "„Toti prezenti” completeaza doar marcajele de pe ecran. Verifica sala si salveaza separat.")
            ),
            h(
              "div",
              { className: "row-actions" },
              h("button", { type: "button", className: "secondary", onClick: markAllPresent, disabled: !shownAthletes.length }, "Marcheaza toti prezenti"),
              h("button", { type: "button", onClick: clearAllMarks, disabled: !markedCount }, "Reseteaza selectia")
            )
          ),
          !singleCorrection && canPickAthletes &&
            h(
              "div",
              { className: "panel stack attendance-v2-picker" },
              h(
                "div",
                { className: "toolbar" },
                h(
                  "div",
                  { className: "attendance-v2-picker-copy" },
                  h("strong", null, mode === "mixt" ? "Exceptii la grupele selectate" : "Alege sportivii pentru antrenamentul individual"),
                  mode === "mixt" && h("small", null, "Daca este nevoie, poti adauga separat un copil din alta grupa.")
                ),
                h(
                  "div",
                  { className: "row-actions" },
                  h("button", { type: "button", onClick: selectAllAvailable, disabled: !availableAthletes.length }, "Selecteaza toti"),
                  h("button", { type: "button", onClick: clearSelectedAthletes, disabled: !selectedAvailableIds.length }, "Goleste"),
                  h(
                    "button",
                    { type: "button", className: "primary", onClick: addSelectedAthletes, disabled: !selectedAvailableIds.length },
                    "Adauga selectatii" + (selectedAvailableIds.length ? ` (${selectedAvailableIds.length})` : "")
                  )
                )
              ),
              availableAthletes.length
                ? h(
                    "ul",
                    { className: "clean-list", style: { maxHeight: "280px", overflow: "auto" } },
                    availableAthletes.map((athlete) =>
                      h(
                        "li",
                        { key: athlete.id },
                        h(
                          "label",
                          { style: { display: "flex", alignItems: "center", gap: "10px", width: "100%", cursor: "pointer" } },
                          h("input", {
                            type: "checkbox",
                            checked: selectedAthleteIds.includes(athlete.id),
                            onChange: () => toggleSelectedAthlete(athlete.id),
                            style: { width: "auto", minHeight: "auto" }
                          }),
                          h("span", null, h("strong", null, athleteName(athlete)), h("small", null, athlete.group || "Fara grupa"))
                        )
                      )
                    )
                  )
                : h(EmptyState, { title: "Nu mai sunt sportivi de adaugat.", text: "Toti sportivii disponibili sunt deja in antrenament." })
            ),
          displayedAthletes.length
            ? h(
                "div",
                { className: `attendance-v2-athletes ${singleCorrection ? "single" : ""}` },
                [...displayedAthletes].sort((a, b) => {
                  const isGuest = athlete => mode === "grupa" ? athlete.group !== group : mode === "mixt" && !selectedMixedGroups.includes(athlete.group);
                  return Number(isGuest(a)) - Number(isGuest(b)) || compareAthletes(a, b);
                }).map((athlete, index, ordered) => {
                  const canRemove = !singleCorrection && (mode !== "grupa" || athlete.group !== group);
                  const currentStatus = attendance[athlete.id] || "";
                  const isGuest = item => mode === "grupa" ? item.group !== group : mode === "mixt" && !selectedMixedGroups.includes(item.group);

                  return h(React.Fragment, { key: athlete.id },
                    !singleCorrection && isGuest(athlete) && (index === 0 || !isGuest(ordered[index - 1])) && h("h3", { style: { gridColumn: "1 / -1" } }, "Din alte grupe"),
                    h("article",
                    { className: `attendance-v2-athlete ${currentStatus ? "marked " + currentStatus : "not-marked"}` },
                    h(
                      "header",
                      null,
                      h("div", null, h("strong", null, athleteName(athlete)), h("small", null, athlete.group || "Fara grupa")),
                      currentStatus
                        ? h("span", { className: "attendance-v2-current" }, currentStatus)
                        : h("span", { className: "attendance-v2-current empty" }, "Nemarcat"),
                      canRemove && h("button", { type: "button", className: "attendance-v2-remove", onClick: () => removeAthlete(athlete.id) }, "Scoate")
                    ),
                    h(
                      "div",
                      { className: "attendance-v2-statuses" },
                      attendanceStatuses.map((status) =>
                        h(
                          "button",
                          {
                            key: status,
                            type: "button",
                            className: currentStatus === status ? `selected ${status}` : status,
                            onClick: () => updateAttendance(athlete.id, status)
                          },
                          status
                        )
                      )
                    )
                  ));
                })
              )
            : h(EmptyState, {
                title: singleCorrection ? "Nu exista un sportiv de corectat." : mode === "grupa" ? "Nu sunt sportivi pentru acest antrenament." : "Nu ai ales sportivi pentru acest antrenament.",
                text:
                  singleCorrection
                    ? "Deschide alta prezenta salvata."
                    : mode === "grupa"
                    ? "Alege altă grupă sau tipul Al doilea antrenament."
                    : mode === "mixt"
                      ? "Alege una sau mai multe grupe de mai sus. Poti adauga apoi si exceptii individuale."
                      : "Bifeaza sportivii si apasa Adauga selectatii."
              }),
          singleCorrection
            ? h(
                "div",
                { className: `attendance-v2-save ${savedNotice ? "ready" : ""}` },
                h(
                  "div",
                  null,
                  savedNotice
                    ? h("strong", { className: "attendance-v2-saved" }, "Corectare confirmată pe server.")
                    : h("strong", null, "Se va modifica numai sportivul ales."),
                  h("small", null, "Toate celelalte statusuri din acest antrenament raman exact cum sunt.")
                ),
                h(
                  "button",
                  {
                    type: "button",
                    className: "primary",
                    onClick: saveSingleCorrection,
                    disabled: !correctionAthleteId || !attendanceStatuses.includes(attendance[correctionAthleteId]) || !draftDirty
                  },
                  "Salveaza corectarea"
                )
              )
            : h(
            "div",
            { className: `attendance-v2-save ${unmarkedCount ? "has-unmarked" : "ready"}` },
            h(
              "div",
              null,
              savedNotice
                ? h("strong", { className: "attendance-v2-saved" }, "Prezență confirmată pe server.")
                : !shownAthletes.length
                  ? h("strong", null, mode === "mixt" ? "Alege cel putin o grupa pentru acest antrenament." : "Alege cel putin un sportiv.")
                : h(
                    "strong",
                    null,
                    unmarkedCount
                      ? `${unmarkedCount} ${unmarkedCount === 1 ? "sportiv este" : "sportivi sunt"} inca ${unmarkedCount === 1 ? "nemarcat" : "nemarcati"}.`
                      : "Toti sportivii au fost verificati."
                  ),
              h("small", null, selectedTraining ? "Editezi o prezenta salvata. Modificarile se aplica doar dupa salvare." : "Este un antrenament nou. Nimic nu este salvat inca.")
            ),
            h(
              "button",
              { type: "button", className: "primary", onClick: saveTraining, disabled: !shownAthletes.length || unmarkedCount > 0 },
              selectedTraining ? "Salveaza modificarile" : `Salveaza prezenta (${markedCount}/${shownAthletes.length})`
            )
          )
        ),
      screen === "istoric" &&
        (historyMonths.length
          ? h(
              "div",
              { className: "attendance-v2-history-months" },
              historyMonths.map((month) => {
                const isOpen = activeHistoryMonth === month.key;

                return h(
                  "section",
                  { key: month.key, className: `attendance-v2-history-month ${isOpen ? "open" : ""}` },
                  h(
                    "button",
                    {
                      type: "button",
                      className: "attendance-v2-history-month-toggle",
                      "aria-expanded": isOpen,
                      onClick: () =>
                        setOpenHistoryMonth((current) => {
                          const effectiveCurrent = current === null ? historyMonths[0]?.key || "" : current;
                          return effectiveCurrent === month.key ? "" : month.key;
                        })
                    },
                    h("span", null, h("strong", null, month.label), h("small", null, `${month.rows.filter((row) => row.type !== "no-training").length} antrenamente / ${month.rows.filter((row) => row.type === "no-training").length} marcaje fără antrenament`)),
                    h("span", { className: "attendance-v2-history-month-action" }, isOpen ? "Ascunde" : "Deschide")
                  ),
                  isOpen &&
                    h(
                      "div",
                      { className: "attendance-v2-history" },
                      month.rows.map((training) => {
                        if (training.type === "no-training") return h("article", { key: training.id, className: "attendance-v2-history-card" },
                          h("strong", null, formatDate(training.date) + " — Nu s-a ținut antrenamentul"),
                          h("p", null, training.scope === "all" ? "Întreaga zi — toate grupele" : "Grupe: " + (training.groups || []).join(" + ")),
                          training.reason && h("p", null, "Motiv: " + training.reason),
                          h("small", null, "Fără absențe; nu intră în calculul prezenței."),
                          h("button", { type: "button", onClick: () => deleteHistory(training) }, "Șterge marcajul")
                        );
                        const historyCounts = countStatuses(training.attendance);
                        const label = displayTrainingLabel(training, activeAthletes);

                        return h(
                          "article",
                          { key: training.id || `${training.date}-${training.group || "antrenament"}`, className: "attendance-v2-history-card" },
                          h(
                            "header",
                            null,
                            h("div", null, h("strong", null, formatDate(training.date)), h("small", null, label),
                              training.savedAt && h("small",null,"Ultima salvare: ",window.CSHeartOperatorReceipts.operatorLabel(training.savedByEmail)," · ",new Date(training.savedAt).toLocaleString("ro-RO",{timeZone:"Europe/Bucharest"}))),
                            h(
                              "div",
                              { className: "row-actions" },
                              h("button", { type: "button", className: "primary", onClick: () => openSingleCorrection(training) }, "Corecteaza un sportiv"),
                              h("button", { type: "button", onClick: () => openHistory(training) }, "Editeaza lista"),
                              h("button", { type: "button", className: "danger", onClick: () => deleteHistory(training) }, "Sterge")
                            )
                          ),
                          h(
                            "div",
                            { className: "attendance-v2-history-counts" },
                            h("span", null, "Prezenti ", h("strong", null, historyCounts.present)),
                            h("span", null, "Absenti ", h("strong", null, historyCounts.absent)),
                            h("span", null, "Invoiti ", h("strong", null, historyCounts.excused)),
                            h("span", null, "Accidentati ", h("strong", null, historyCounts.injured))
                          )
                        );
                      })
                    )
                );
              })
            )
          : h(EmptyState, { title: "Nu exista prezente salvate.", text: "Dupa prima salvare, antrenamentul va aparea aici." }))
    );
  }

  window.AttendanceView = AttendanceView;
  window.CSHeartComponents = {
    ...window.CSHeartComponents,
    AttendanceView
  };
})();
