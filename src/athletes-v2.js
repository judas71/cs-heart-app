(function () {
  const h = React.createElement;
  const { isFeeDueForMonth } = window.CSHeartMembershipFees;
  const normalizePersonName = window.CSHeartAthleteNormalization?.normalizePersonName
    || ((value) => String(value || "").trim().replace(/\s+/g, " ").toLocaleUpperCase("ro-RO"));
  const normalizeGroupLabel = window.CSHeartAthleteNormalization?.normalizeGroupLabel
    || ((value) => String(value || "").trim().replace(/\s+/g, " ").toLocaleUpperCase("ro-RO"));

  function athleteName(athlete) {
    return `${athlete.lastName || ""} ${athlete.firstName || ""}`.trim();
  }

  function whatsappPhone(value) {
    let digits = String(value || "").replace(/\D/g, "");

    if (digits.startsWith("00")) digits = digits.slice(2);
    if (digits.startsWith("0")) digits = `40${digits.slice(1)}`;
    if (digits.length === 9 && digits.startsWith("7")) digits = `40${digits}`;

    return /^40\d{9}$/.test(digits) ? digits : "";
  }

  function openParentWhatsApp(athlete, text) {
    const phone = whatsappPhone(athlete?.parentPhone);
    if (!phone) return false;

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
    const popup = window.open(url, "_blank", "noopener,noreferrer");
    if (!popup) window.location.href = url;
    return true;
  }

  function getGroups(athletes) {
    return [...new Set(athletes.map((athlete) => athlete.group).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "ro", { numeric: true })
    );
  }

  function normalizeBirthYear(value) {
    const match = String(value || "").match(/(?:^|\s)((?:19|20)\d{2})(?=\s|$)/);
    return match ? match[1] : "";
  }

  function getBirthYear(athlete) {
    return normalizeBirthYear(athlete?.birthYear) || normalizeBirthYear(athlete?.notes);
  }

  function getBirthYearGroups(athletes) {
    const years = [...new Set(athletes.map(getBirthYear).filter(Boolean))].sort((a, b) => Number(a) - Number(b));
    if (athletes.some((athlete) => !getBirthYear(athlete))) years.push("unknown");
    return years;
  }

  function normalizeFrbLicense(value) {
    return String(value || "")
      .trim()
      .replace(/^FRB\s*[:#-]?\s*/i, "")
      .replace(/\s+/g, " ");
  }

  function getFrbLicense(athlete) {
    const saved = normalizeFrbLicense(athlete?.frbLicense);
    if (saved) return saved;

    const match = String(athlete?.notes || "").match(/(?:^|\s)FRB\s*[:#-]?\s*([A-Z0-9/-]+)/i);
    return match ? normalizeFrbLicense(match[1]) : "";
  }

  function initials(athlete) {
    return [athlete.firstName, athlete.lastName]
      .filter(Boolean)
      .map((part) => part.trim().charAt(0))
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }

  function getMedicalExpiry(athlete) {
    return (
      athlete.medicalVisaTo ||
      athlete.medicalVisaExpiry ||
      athlete.medicalExpiry ||
      athlete.medicalValidUntil ||
      athlete.medicalVisaValidUntil ||
      athlete.visaMedicalaPanaLa ||
      ""
    );
  }

  function isActiveAthlete(athlete) {
    return athlete.active !== false;
  }

  function hasValidMedicalVisa(athlete) {
    const expiry = getMedicalExpiry(athlete);
    if (!expiry) return false;
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    return new Date(`${expiry}T23:59:59`) >= endOfToday;
  }

  function getAttendance(athleteId, trainings) {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const entries = trainings
      .filter(
        (training) =>
          String(training.date || "").startsWith(currentMonth) &&
          training.attendance &&
          training.attendance[athleteId]
      );

    if (!entries.length) return null;
    const present = entries.filter((training) => training.attendance[athleteId] === "prezent").length;
    return Math.round((present / entries.length) * 100);
  }

  function currentMonthValue() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }

  function getAttendanceDetails(athleteId, trainings, month) {
    const rows = trainings
      .filter(
        (training) =>
          String(training.date || "").startsWith(month) &&
          training.attendance &&
          training.attendance[athleteId]
      )
      .map((training) => ({
        id: training.id || `${training.date}-${training.group || "antrenament"}`,
        date: training.date,
        group: training.group || "",
        type: training.type || "grupa",
        status: training.attendance[athleteId]
      }))
      .sort((first, second) => String(second.date || "").localeCompare(String(first.date || "")));

    const counts = rows.reduce(
      (result, row) => {
        if (row.status === "prezent") result.present += 1;
        if (row.status === "absent") result.absent += 1;
        if (row.status === "\u00eenvoit") result.excused += 1;
        if (row.status === "accidentat") result.injured += 1;
        return result;
      },
      { present: 0, absent: 0, excused: 0, injured: 0 }
    );

    return {
      rows,
      counts,
      percentage: rows.length ? Math.round((counts.present / rows.length) * 100) : null
    };
  }

  function attendanceStatusLabel(status) {
    if (status === "prezent") return "Prezent";
    if (status === "absent") return "Absent";
    if (status === "\u00eenvoit") return "\u00cenvoit";
    if (status === "accidentat") return "Accidentat";
    return status || "-";
  }

  function trainingLabel(row) {
    if (row.type === "individual") return "Individual";
    if (row.type === "mixt") return "Mixt";
    return row.group ? `Grupa ${row.group}` : "Antrenament";
  }

  function getOutstanding(athlete, fees) {
    const currentMonth = new Date().toISOString().slice(0, 7);
    if (!athlete.joinMonth || athlete.joinMonth > currentMonth) return 0;

    const [startYear, startMonth] = athlete.joinMonth.split("-").map(Number);
    const [endYear, endMonth] = currentMonth.split("-").map(Number);
    const cursor = new Date(Date.UTC(startYear, startMonth - 1, 1));
    const end = new Date(Date.UTC(endYear, endMonth - 1, 1));
    let balance = 0;

    while (cursor <= end) {
      const month = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`;
      const fee = fees.find((item) => item.athleteId === athlete.id && item.month === month);
      const due = isFeeDueForMonth(athlete, month)
        ? Number(fee?.amountDue ?? athlete.feeDue ?? 200)
        : 0;
      const paid = Number(fee?.amountPaid || 0);

      balance += due - paid;
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }

    return Math.max(balance, 0);
  }

  function formatMoney(value) {
    return `${Number(value || 0).toLocaleString("ro-RO")} lei`;
  }

  function formatCurrency(value, currency = "lei") {
    return `${Number(value || 0).toLocaleString("ro-RO")} ${currency === "euro" ? "euro" : "lei"}`;
  }

  function formatDate(value) {
    if (!value) return "-";
    const parts = String(value).split("-");
    return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : value;
  }

  function paymentCurrency(payment) {
    return payment.currency || "lei";
  }

  function paymentType(payment) {
    return !payment.paymentType || payment.paymentType === "plata" ? "incasare" : payment.paymentType;
  }

  function paymentTypeLabel(payment) {
    const type = paymentType(payment);
    if (type === "cheltuiala") return "Plată";
    if (type === "retur") return "Retur de sume";
    if (type === "avans") return "Avans";
    return "Încasare";
  }

  function isOutgoingPayment(payment) {
    return ["avans", "cheltuiala", "retur"].includes(paymentType(payment));
  }

  function feePaymentStatus(fee) {
    const paid = Number(fee.amountPaid || 0);
    const due = Number(fee.amountDue || 0);
    if (paid <= 0) return "Neplătită";
    if (due > 0 && paid < due) return "Parțial plătită";
    return "Plătită";
  }

  function feePaymentRows(fee) {
    if (Array.isArray(fee.payments)) {
      return fee.payments
        .filter((payment) => Number(payment.amount || 0) > 0)
        .map((payment) => ({ fee, payment }));
    }

    if (Number(fee.amountPaid || 0) <= 0 && !fee.paymentDate) return [];
    return [{
      fee,
      payment: {
        id: `legacy-${fee.id || `${fee.athleteId}-${fee.month}`}`,
        amount: Number(fee.amountPaid || 0),
        date: fee.paymentDate || "",
        method: fee.method || "cash",
        notes: fee.notes || ""
      }
    }];
  }

  function Field({ label, children }) {
    return h("label", { className: "field" }, h("span", null, label), children);
  }

  function RomanianDateInput({ value, onChange }) {
    const [text, setText] = React.useState(() => value ? formatDate(value) : "");
    function change(event) {
      const raw = event.target.value;
      setText(raw);
      const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw.trim());
      let iso = "";
      let valid = !raw.trim();
      if (match) {
        iso = match[3] + "-" + match[2] + "-" + match[1];
        const date = new Date(iso + "T12:00:00Z");
        valid = !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso;
      }
      event.target.setCustomValidity(valid ? "" : "Scrie o dată validă în format zi.lună.an, de exemplu 02.10.2026.");
      if (valid) onChange(iso);
    }
    return h("input", { type: "text", value: text, onChange: change, placeholder: "zz.ll.aaaa",
      maxLength: 10, title: "Zi.lună.an — exemplu: 02.10.2026" });
  }

  function AthleteFormV2({ initialValue, onSave, onCancel, formRef }) {
    const [form, setForm] = React.useState(() => {
      const base = initialValue || {
        firstName: "",
        lastName: "",
        group: "",
        parentPhone: "",
        active: true,
        feeDue: 250,
        birthYear: "",
        frbLicense: "",
        notes: "",
        joinMonth: new Date().toISOString().slice(0, 7),
        medicalVisaFrom: "",
        medicalVisaTo: "",
        authorizationValidUntil: ""
      };

      return { ...base, birthYear: getBirthYear(base), frbLicense: getFrbLicense(base) };
    });

    function update(field, value) {
      setForm((current) => ({ ...current, [field]: value }));
    }

    const leaving = initialValue && isActiveAthlete(initialValue) && !form.active;
    const [departureChoice, setDepartureChoice] = React.useState("");
    function updateStatus(value) {
      const active = value === "active";
      setDepartureChoice("");
      setForm((current) => ({
        ...current,
        active,
        ...(!active && (isActiveAthlete(initialValue || {}) || !current.inactiveMonth)
          ? { inactiveMonth: new Date().toISOString().slice(0, 7) }
          : {})
      }));
    }

    function submit(event) {
      event.preventDefault();
      if (!form.firstName.trim() || !form.lastName.trim() || !form.group.trim()) return;
      if (leaving && !departureChoice) return;
      onSave({
        ...form,
        firstName: normalizePersonName(form.firstName),
        lastName: normalizePersonName(form.lastName),
        group: normalizeGroupLabel(form.group),
        birthYear: normalizeBirthYear(form.birthYear),
        frbLicense: normalizeFrbLicense(form.frbLicense),
        feeDue: Number(
          form.feeDue === "" || form.feeDue === undefined || form.feeDue === null
            ? (initialValue ? 200 : 250)
            : form.feeDue
        )
      }, leaving ? departureChoice : "");
    }

    return h(
      "form",
      { className: "panel form-grid athletes-v2-form", onSubmit: submit, ref: formRef, tabIndex: -1 },
      h(Field, { label: "Nume" }, h("input", { value: form.lastName || "", onChange: (e) => update("lastName", e.target.value), required: true })),
      h(Field, { label: "Prenume" }, h("input", { value: form.firstName || "", onChange: (e) => update("firstName", e.target.value), required: true })),
      h(Field, { label: "Grupa" }, h("input", { value: form.group || "", onChange: (e) => update("group", e.target.value), placeholder: "U14", required: true })),
      h(Field, { label: "Telefon părinte" }, h("input", { value: form.parentPhone || "", onChange: (e) => update("parentPhone", e.target.value), inputMode: "tel" })),
      h(Field, { label: "Taxă normală lunară" }, h("input", { type: "number", min: "0", step: "1", value: form.feeDue ?? 200, onChange: (e) => update("feeDue", e.target.value), inputMode: "numeric" })),
      h(Field, { label: "Luna înscrierii" }, h("input", { type: "month", value: form.joinMonth || "", onChange: (e) => update("joinMonth", e.target.value) })),
      h(Field, { label: "Viză medicală de la (zi.lună.an)" }, h(RomanianDateInput, { value: form.medicalVisaFrom || "", onChange: (value) => update("medicalVisaFrom", value) })),
      h(Field, { label: "Viză medicală până la (zi.lună.an)" }, h(RomanianDateInput, { value: form.medicalVisaTo || getMedicalExpiry(form), onChange: (value) => update("medicalVisaTo", value) })),
      h(Field, { label: "Valabilitate împuternicire (zi.lună.an)" }, h(RomanianDateInput, { value: form.authorizationValidUntil || "", onChange: (value) => update("authorizationValidUntil", value) })),
      h(Field, { label: "Anul nașterii" }, h("input", { type: "number", min: "1900", max: String(new Date().getFullYear()), step: "1", value: form.birthYear || "", onChange: (e) => update("birthYear", e.target.value), placeholder: "ex. 2012", inputMode: "numeric" })),
      h(Field, { label: "Status" }, h("select", { value: form.active ? "active" : "inactive", onChange: (e) => updateStatus(e.target.value) }, h("option", { value: "active" }, "Activ"), h("option", { value: "inactive" }, "Inactiv"))),
      !form.active && h(Field, { label: "Luna trecerii la inactiv" }, h("input", { type: "month", value: form.inactiveMonth || new Date().toISOString().slice(0, 7), min: form.joinMonth || undefined, onChange: (e) => { setDepartureChoice(""); update("inactiveMonth", e.target.value); }, required: true })),
      leaving && h(Field, { label: "Taxa lunii plecării" },
        h("select", { required: true, value: departureChoice, onChange: e => setDepartureChoice(e.target.value) },
          h("option", { value: "" }, "Alege ce faci cu taxa…"),
          h("option", { value: "keep" }, "Păstrez taxa"),
          h("option", { value: "waive" }, "Renunț la suma neplătită din această lună"))),
      leaving && h("p", null, "Încasările și restanțele vechi se păstrează. Din luna următoare nu se mai calculează taxe."),
      h(Field, { label: "Legitimație FRB" }, h("input", { value: form.frbLicense || "", onChange: (e) => update("frbLicense", e.target.value), placeholder: "ex. 5064219", inputMode: "numeric" })),
      h(Field, { label: "Observații" }, h("textarea", { value: form.notes || "", onChange: (e) => update("notes", e.target.value), rows: 3 })),
      h("div", { className: "form-actions" }, h("button", { className: "primary", type: "submit" }, "Salvează"), h("button", { type: "button", onClick: onCancel }, "Anulează"))
    );
  }

  function StatusPill({ tone, children, onClick, actionLabel }) {
    if (onClick) {
      return h(
        "button",
        {
          className: `pill athlete-v2-status-action ${tone || ""}`,
          type: "button",
          onClick,
          "aria-label": actionLabel
        },
        children
      );
    }

    return h("span", { className: `pill ${tone || ""}` }, children);
  }

  function AthleteCard({ athlete, trainings, fees, onEdit, onProfile, onTaxes }) {
    const attendance = getAttendance(athlete.id, trainings);
    const outstanding = getOutstanding(athlete, fees);
    const medicalValid = hasValidMedicalVisa(athlete);

    return h(
      "article",
      { className: "athlete-v2-card" },
      h(
        "div",
        { className: "athlete-v2-card-head" },
        h("div", { className: "athlete-v2-avatar", "aria-hidden": "true" }, initials(athlete)),
        h(
          "div",
          { className: "athlete-v2-identity" },
          h("strong", null, athleteName(athlete)),
          h("span", null, athlete.group || "Fără grupă")
        )
      ),
      h(
        "div",
        { className: "athlete-v2-statuses" },
        h(
          StatusPill,
          {
            tone: isActiveAthlete(athlete) ? "ok" : "muted",
            onClick: onEdit,
            actionLabel: `${isActiveAthlete(athlete) ? "Activ" : "Inactiv"} — modifică statusul sportivului`
          },
          isActiveAthlete(athlete) ? "Activ" : "Inactiv"
        ),
        h(
          StatusPill,
          {
            tone: medicalValid ? "ok" : "warn",
            onClick: onEdit,
            actionLabel: `${medicalValid ? "Viză valabilă" : "Fără viză"} — actualizează viza medicală`
          },
          medicalValid ? "Viză valabilă" : "Fără viză"
        ),
        h(
          StatusPill,
          {
            tone: outstanding > 0 ? "danger-soft" : "ok",
            onClick: onTaxes,
            actionLabel: `${outstanding > 0 ? `Restanță ${formatMoney(outstanding)}` : "Taxe la zi"} — deschide taxele`
          },
          outstanding > 0 ? `Restanță ${formatMoney(outstanding)}` : "Taxe la zi"
        )
      ),
      h(
        "div",
        { className: "athlete-v2-summary" },
        h("span", null, "Prezență luna curentă"),
        h("strong", null, attendance === null ? "Fără date" : `${attendance}%`)
      ),
      h(
        "div",
        { className: "athlete-v2-actions" },
        h("button", { onClick: onEdit }, "Editează"),
        h("button", { className: "primary", onClick: onProfile }, "Deschide fișa")
      )
    );
  }

  function PaymentHistoryV2({ athlete, fees, otherPayments = [] }) {
    const feeRows = fees
      .filter((fee) => fee.athleteId === athlete.id)
      .flatMap(feePaymentRows)
      .sort((a, b) => String(b.payment.date || b.fee.month || "").localeCompare(String(a.payment.date || a.fee.month || "")));
    const otherRows = otherPayments
      .filter((payment) => payment.athleteId === athlete.id)
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const feeTotal = feeRows.reduce((sum, row) => sum + Number(row.payment.amount || 0), 0);
    const otherIncomingLei = otherRows
      .filter((payment) => paymentCurrency(payment) === "lei" && !isOutgoingPayment(payment))
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    const otherIncomingEuro = otherRows
      .filter((payment) => paymentCurrency(payment) === "euro" && !isOutgoingPayment(payment))
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

    return h(
      "section",
      { className: "athlete-v2-payments" },
      h("div", { className: "athlete-v2-payments-head" }, h("div", null, h("h3", null, "Istoric încasări"), h("p", null, `Toate operațiunile pentru ${athleteName(athlete)}`))),
      h(
        "div",
        { className: "athlete-v2-payment-summary" },
        h("div", null, h("span", null, "Taxe încasate"), h("strong", null, formatMoney(feeTotal))),
        h("div", null, h("span", null, "Alte încasări lei"), h("strong", null, formatMoney(otherIncomingLei))),
        h("div", null, h("span", null, "Alte încasări euro"), h("strong", null, formatCurrency(otherIncomingEuro, "euro")))
      ),
      h("h4", null, "Taxe lunare"),
      feeRows.length
        ? h(
            "div",
            { className: "table-wrap wide" },
            h(
              "table",
              null,
              h("thead", null, h("tr", null, ["Data", "Luna", "Încasat", "Metoda", "Status", "Observații"].map((head) => h("th", { key: head }, head)))),
              h(
                "tbody",
                null,
                feeRows.map(({ fee, payment }) =>
                  h(
                    "tr",
                    { key: payment.id || `${fee.athleteId}-${fee.month}-${payment.date}-${payment.amount}` },
                    h("td", { "data-label": "Data" }, formatDate(payment.date)),
                    h("td", { "data-label": "Luna" }, fee.month || "-"),
                    h("td", { "data-label": "Încasat" }, h("strong", null, formatMoney(payment.amount))),
                    h("td", { "data-label": "Metoda" }, payment.method || "-"),
                    h("td", { "data-label": "Status" }, feePaymentStatus(fee)),
                    h("td", { "data-label": "Observații" }, payment.notes || "-")
                  )
                )
              )
            )
          )
        : h("p", { className: "athlete-v2-payment-empty" }, "Nu există taxe încasate pentru acest sportiv."),
      h("h4", null, "Alte încasări / plăți"),
      otherRows.length
        ? h(
            "div",
            { className: "table-wrap wide" },
            h(
              "table",
              null,
              h("thead", null, h("tr", null, ["Data", "Categorie", "Tip", "Sumă", "Metoda", "Observații"].map((head) => h("th", { key: head }, head)))),
              h(
                "tbody",
                null,
                otherRows.map((payment) =>
                  h(
                    "tr",
                    { key: payment.id || `${payment.date}-${payment.category}-${payment.amount}` },
                    h("td", { "data-label": "Data" }, formatDate(payment.date)),
                    h("td", { "data-label": "Categorie" }, payment.category || "-"),
                    h("td", { "data-label": "Tip" }, paymentTypeLabel(payment)),
                    h("td", { "data-label": "Sumă" }, h("strong", { className: isOutgoingPayment(payment) ? "arrears" : "" }, `${isOutgoingPayment(payment) ? "- " : ""}${formatCurrency(payment.amount, paymentCurrency(payment))}`)),
                    h("td", { "data-label": "Metoda" }, payment.method || "-"),
                    h("td", { "data-label": "Observații" }, payment.notes || "-")
                  )
                )
              )
            )
          )
        : h("p", { className: "athlete-v2-payment-empty" }, "Nu există alte încasări sau plăți pentru acest sportiv.")
    );
  }

  function AttendanceHistoryV2({ athlete, trainings }) {
    const [month, setMonth] = React.useState(currentMonthValue());
    const [shareText, setShareText] = React.useState("");
    const [shareNotice, setShareNotice] = React.useState("");
    const details = getAttendanceDetails(athlete.id, trainings, month);
    const daysOff = trainings.filter((training) => training.date?.startsWith(month) && window.CSHeartNoTraining?.affected(training, athlete)).sort((a, b) => a.date.localeCompare(b.date));
    const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString("ro-RO", {
      month: "long",
      year: "numeric"
    });

    function changeMonth(nextMonth) {
      setMonth(nextMonth || currentMonthValue());
      setShareText("");
      setShareNotice("");
    }

    function attendanceMessage() {
      const dates = [...details.rows]
        .reverse()
        .map((row) => `${formatDate(row.date)} - ${attendanceStatusLabel(row.status)} (${trainingLabel(row)})`)
        .join("\n");

      return [
        "CS HEART - Situatie prezenta",
        `Sportiv: ${athleteName(athlete)}`,
        `Luna: ${monthLabel}`,
        "",
        `Antrenamente inregistrate: ${details.rows.length}`,
        `Prezent: ${details.counts.present}`,
        `Absent: ${details.counts.absent}`,
        `Invoit: ${details.counts.excused}`,
        `Accidentat: ${details.counts.injured}`,
        `Procent prezenta: ${details.percentage === null ? "-" : details.percentage + "%"}`,
        "",
        "Detalii:",
        dates,
        ...daysOff.map((row) => `${formatDate(row.date)} - Nu s-a ținut antrenamentul${row.reason ? ": " + row.reason : ""} (nu influențează procentul)`)
      ].join("\n");
    }

    function prepareShare() {
      if (!details.rows.length && !daysOff.length) return;
      setShareText(attendanceMessage());
      setShareNotice("");
    }

    async function sendAttendance() {
      const text = String(shareText || "").trim();
      if (!text) return;

      if (openParentWhatsApp(athlete, text)) {
        setShareNotice("Conversația WhatsApp cu părintele a fost deschisă. Verifică mesajul și apasă Trimite.");
        return;
      }

      try {
        if (navigator.share) {
          await navigator.share({ title: "CS HEART - Situatie prezenta", text });
          setShareNotice("Situatia a fost pregatita pentru trimitere.");
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(text);
          setShareNotice("Mesajul a fost copiat. Il poti lipi in WhatsApp.");
        } else {
          window.prompt("Copiaza mesajul pentru WhatsApp:", text);
        }
      } catch (error) {
        if (error?.name !== "AbortError") alert("Nu am putut distribui situatia. Incearca din nou.");
      }
    }

    return h(
      "section",
      { className: "athlete-v2-attendance", id: "athlete-attendance-card" },
      h(
        "div",
        { className: "athlete-v2-attendance-head" },
        h(
          "div",
          null,
          h("h3", null, "Prezen\u021b\u0103 detaliat\u0103"),
          h("p", null, `Situa\u021bia pentru ${monthLabel}`)
        ),
        h(
          "div",
          { className: "athlete-v2-attendance-actions" },
          h(
            "label",
            { className: "athlete-v2-attendance-month" },
            h("span", null, "Alege luna"),
            h("input", {
              type: "month",
              value: month,
              onInput: (event) => changeMonth(event.target.value),
              onChange: (event) => changeMonth(event.target.value)
            })
          ),
          h("button", { type: "button", className: "primary", onClick: prepareShare, disabled: !details.rows.length && !daysOff.length }, "Trimite parintelui")
        )
      ),
      h(
        "div",
        { className: "athlete-v2-attendance-summary" },
        h("article", { className: "percentage" }, h("span", null, "Prezen\u021b\u0103"), h("strong", null, details.percentage === null ? "-" : `${details.percentage}%`)),
        h("article", { className: "present" }, h("span", null, "Prezent"), h("strong", null, details.counts.present)),
        h("article", { className: "absent" }, h("span", null, "Absent"), h("strong", null, details.counts.absent)),
        h("article", { className: "excused" }, h("span", null, "\u00cenvoit"), h("strong", null, details.counts.excused)),
        h("article", { className: "injured" }, h("span", null, "Accidentat"), h("strong", null, details.counts.injured))
      ),
      h(
        "p",
        { className: "athlete-v2-attendance-explanation" },
        "Procentul este calculat doar din antrenamentele lunii alese la care sportivul apare \u00een prezen\u021b\u0103."
      ),
      shareText &&
        h(
          "div",
          { className: "athlete-v2-attendance-share" },
          h("div", null, h("strong", null, "Previzualizare pentru parinte"), h("p", null, "Poti corecta textul inainte de trimitere.")),
          h("textarea", { value: shareText, rows: 13, onChange: (event) => { setShareText(event.target.value); setShareNotice(""); } }),
          shareNotice && h("strong", { className: "athlete-v2-attendance-share-notice" }, shareNotice),
          h(
            "div",
            { className: "row-actions" },
            h(
              "button",
              { type: "button", className: "primary", onClick: sendAttendance },
              whatsappPhone(athlete.parentPhone) ? "Deschide WhatsApp" : "WhatsApp / copiază"
            ),
            h("button", { type: "button", onClick: () => { setShareText(""); setShareNotice(""); } }, "Inchide")
          )
        ),
      daysOff.length > 0 && h("div", { className: "athlete-v2-attendance-list" }, daysOff.map((row) => h("article", { key: row.id, className: "athlete-v2-attendance-row" },
        h("div", null, h("strong", null, formatDate(row.date)), h("small", null, row.reason || "Fără antrenament")),
        h("span", null, "Nu s-a ținut — fără absențe")
      ))),
      details.rows.length
        ? h(
            "div",
            { className: "athlete-v2-attendance-list" },
            details.rows.map((row) =>
              h(
                "article",
                { key: row.id, className: `athlete-v2-attendance-row ${row.status}` },
                h("div", null, h("strong", null, formatDate(row.date)), h("small", null, trainingLabel(row))),
                h("span", { className: `athlete-v2-attendance-status ${row.status}` }, attendanceStatusLabel(row.status))
              )
            )
          )
        : h(
            "div",
            { className: "athlete-v2-attendance-empty" },
            h("strong", null, "Nu exist\u0103 prezen\u021be pentru luna aleas\u0103."),
            h("p", null, "Alege alt\u0103 lun\u0103 pentru a vedea istoricul sportivului.")
          )
    );
  }

  function AthleteDocuments({ athlete, registrationRequests, onNavigate }) {
    const references = athlete.documentRefs || [];
    const documents = references.map((reference) => {
      const request = registrationRequests.find((item) => item.id === reference.requestId);
      return { ...reference, request };
    });

    return h(
      "section",
      { className: "athlete-v2-documents" },
      h("div", null, h("h3", null, "Documente și acorduri"), h("p", null, "Cererile online legate de această fișă rămân în istoricul clubului.")),
      documents.length
        ? documents.map((document) => h(
            "div",
            { className: "athlete-v2-document-row", key: document.requestId },
            h("div", null,
              h("strong", null, document.requestType === "update" ? "Actualizare date și condiții" : "Cerere de înscriere"),
              h("span", null, ` · ${document.submittedAtClient ? formatDate(document.submittedAtClient.slice(0, 10)) : "dată indisponibilă"}`)
            ),
            h("button", { type: "button", onClick: () => onNavigate("inscrieri") }, document.request ? "Deschide cererea" : "Vezi istoricul")
          ))
        : h("p", null, "Nu există încă documente online legate de această fișă.")
    );
  }

  function AthleteProfile({ athlete, trainings, fees, otherPayments, registrationRequests, onClose, onEdit, onNavigate, profileRef }) {
    const attendance = getAttendance(athlete.id, trainings);
    const outstanding = getOutstanding(athlete, fees);
    const expiry = getMedicalExpiry(athlete);
    const birthYear = getBirthYear(athlete);
    const frbLicense = getFrbLicense(athlete);

    function scrollToAttendance() {
      window.requestAnimationFrame(() => {
        document.getElementById("athlete-attendance-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    return h(
      "div",
      { className: "panel athlete-v2-profile", ref: profileRef, tabIndex: -1 },
      h(
        "div",
        { className: "athlete-v2-profile-head" },
        h(
          "div",
          null,
          h("p", { className: "eyebrow" }, athlete.group),
          h("h2", null, athleteName(athlete)),
          h("p", { className: "athlete-v2-profile-meta" }, `${birthYear ? `Anul ${birthYear}` : "An necompletat"} • ${frbLicense ? `Legitimație FRB ${frbLicense}` : "Legitimație FRB necompletată"}`)
        ),
        h(
          "div",
          { className: "athlete-v2-profile-head-actions" },
          h("button", { className: "primary", onClick: onEdit }, "Editează sportivul"),
          h("button", { onClick: onClose }, "Închide")
        )
      ),
      h(
        "div",
        { className: "athlete-v2-profile-grid" },
        h("div", null, h("span", null, "Telefon părinte"), h("strong", null, athlete.parentPhone || "Necompletat")),
        h(
          "button",
          { className: "athlete-v2-profile-action", type: "button", onClick: scrollToAttendance },
          h("span", null, "Prezență luna curentă"),
          h("strong", null, attendance === null ? "Fără date" : `${attendance}%`),
          h("small", null, "Vezi fișa lunară ↓")
        ),
        h(
          "button",
          { className: "athlete-v2-profile-action", type: "button", onClick: () => onNavigate("taxe") },
          h("span", null, "Situație taxe"),
          h("strong", null, outstanding > 0 ? formatMoney(outstanding) : "La zi"),
          h("small", null, "Deschide taxele →")
        ),
        h(
          "button",
          { className: "athlete-v2-profile-action", type: "button", onClick: onEdit },
          h("span", null, "Viză medicală"),
          h("strong", null, expiry ? formatDate(expiry) : "Neînregistrată"),
          h("small", null, "Actualizează viza →")
        ),
        h(
          "button",
          { className: "athlete-v2-profile-action", type: "button", onClick: onEdit },
          h("span", null, "Valabilitate împuternicire"),
          h("strong", null, athlete.authorizationValidUntil ? formatDate(athlete.authorizationValidUntil) : "Necompletată"),
          h("small", null, "Modifică data expirării →")
        )
      ),
      athlete.notes && h("div", { className: "athlete-v2-notes" }, h("span", null, "Observații"), h("p", null, athlete.notes)),
      h(AthleteDocuments, { athlete, registrationRequests, onNavigate }),
      h(AttendanceHistoryV2, { athlete, trainings }),
      h(PaymentHistoryV2, { athlete, fees, otherPayments })
    );
  }

  function AthletesViewV2({ athletes, trainings = [], fees = [], otherPayments = [], registrationRequests = [], onAdd, onUpdate, onNavigate = () => {} }) {
    const [editingId, setEditingId] = React.useState(null);
    const [profileId, setProfileId] = React.useState(null);
    const [isAdding, setAdding] = React.useState(false);
    const [query, setQuery] = React.useState("");
    const [statusFilter, setStatusFilter] = React.useState("active");
    const [groupFilter, setGroupFilter] = React.useState("toate");
    const [viewMode, setViewMode] = React.useState("groups");
    const profileRef = React.useRef(null);
    const formRef = React.useRef(null);
    const effectiveTrainings =
      trainings.length > 0
        ? trainings
        : window.CSHeartStorage?.loadState?.().trainings || [];

    function matchesStatus(athlete) {
      if (statusFilter === "active") return isActiveAthlete(athlete);
      if (statusFilter === "inactive") return !isActiveAthlete(athlete);
      if (statusFilter === "medical") return isActiveAthlete(athlete) && !hasValidMedicalVisa(athlete);
      if (statusFilter === "overdue") return isActiveAthlete(athlete) && getOutstanding(athlete, fees) > 0;
      return true;
    }

    const groups = getGroups(athletes.filter(matchesStatus));

    const filtered = athletes
      .filter(matchesStatus)
      .filter((athlete) => viewMode !== "groups" || groupFilter === "toate" || athlete.group === groupFilter)
      .filter((athlete) => `${athleteName(athlete)} ${athlete.group || ""} ${getBirthYear(athlete)} ${getFrbLicense(athlete)}`.toLocaleLowerCase("ro").includes(query.toLocaleLowerCase("ro")));

    const birthYearGroups = getBirthYearGroups(filtered);

    const metrics = [
      { id: "active", label: "Activi", value: athletes.filter(isActiveAthlete).length, detail: "în loturile curente" },
      { id: "inactive", label: "Inactivi", value: athletes.filter((athlete) => !isActiveAthlete(athlete)).length, detail: "păstrați în arhivă" },
      { id: "medical", label: "Fără viză", value: athletes.filter((athlete) => isActiveAthlete(athlete) && !hasValidMedicalVisa(athlete)).length, detail: "necesită actualizare" },
      { id: "overdue", label: "Restanțieri", value: athletes.filter((athlete) => isActiveAthlete(athlete) && getOutstanding(athlete, fees) > 0).length, detail: "au taxe restante" }
    ];

    const profileAthlete = athletes.find((athlete) => athlete.id === profileId);

    React.useEffect(() => {
      if (!profileId || !profileRef.current) return;

      const frame = window.requestAnimationFrame(() => {
        profileRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        profileRef.current?.focus({ preventScroll: true });
      });

      return () => window.cancelAnimationFrame(frame);
    }, [profileId]);

    React.useEffect(() => {
      if ((!editingId && !isAdding) || !formRef.current) return;

      const frame = window.requestAnimationFrame(() => {
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        formRef.current?.focus({ preventScroll: true });
      });

      return () => window.cancelAnimationFrame(frame);
    }, [editingId, isAdding]);

    function openProfile(athleteId) {
      setEditingId(null);
      setAdding(false);

      if (profileId === athleteId && profileRef.current) {
        profileRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
        profileRef.current.focus({ preventScroll: true });
        return;
      }

      setProfileId(athleteId);
    }

    return h(
      "section",
      { className: "stack athletes-v2" },
      h(
        "div",
        { className: "athletes-v2-hero" },
        h("div", null, h("p", { className: "eyebrow" }, "Centrul de comandă"), h("h2", null, "Sportivi"), h("p", null, "Vezi rapid cine are nevoie de atenție.")),
        h("input", { type: "search", value: query, onChange: (e) => setQuery(e.target.value), placeholder: "Caută după nume sau categorie…" }),
        h("button", { className: "primary", onClick: () => { setAdding(true); setEditingId(null); } }, "Adaugă sportiv")
      ),
      h(
        "div",
        { className: "athletes-v2-metrics" },
        metrics.map((metric) =>
          h(
            "button",
            {
              key: metric.id,
              className: `athletes-v2-metric ${statusFilter === metric.id ? "selected" : ""}`,
              onClick: () => {
                setStatusFilter(metric.id);
                setGroupFilter("toate");
              },
              "aria-pressed": statusFilter === metric.id
            },
            h("span", null, metric.label),
            h("strong", null, metric.value),
            h("small", null, metric.detail)
          )
        )
      ),
      isAdding &&
        h(AthleteFormV2, {
          key: "new-athlete",
          formRef,
          onSave: (athlete) => {
            onAdd(athlete);
            setAdding(false);
          },
          onCancel: () => setAdding(false)
        }),
      editingId &&
        h(AthleteFormV2, {
          key: editingId,
          formRef,
          initialValue: athletes.find((athlete) => athlete.id === editingId),
          onSave: (updated, choice) => {
            onUpdate(editingId, updated, choice);
            setEditingId(null);
          },
          onCancel: () => setEditingId(null)
        }),
      profileAthlete &&
        h(AthleteProfile, {
          athlete: profileAthlete,
          trainings: effectiveTrainings,
          fees,
          otherPayments,
          registrationRequests,
          onClose: () => setProfileId(null),
          onEdit: () => {
            setEditingId(profileAthlete.id);
            setProfileId(null);
            setAdding(false);
          },
          onNavigate,
          profileRef
        }),
      h(
        "div",
        { className: "athletes-v2-filterbar" },
        h(
          "div",
          { className: "athletes-v2-filter-controls" },
          h(
            "div",
            { className: "athletes-v2-view-switch", "aria-label": "Mod de vizualizare" },
            h("span", null, "Vizualizare"),
            h("button", { type: "button", className: viewMode === "groups" ? "selected" : "", onClick: () => setViewMode("groups"), "aria-pressed": viewMode === "groups" }, "Pe grupe"),
            h("button", { type: "button", className: viewMode === "birthYear" ? "selected" : "", onClick: () => setViewMode("birthYear"), "aria-pressed": viewMode === "birthYear" }, "Pe anul nașterii")
          ),
          viewMode === "groups" && h(
            "div",
            { className: "athletes-v2-group-filters", "aria-label": "Categorii" },
            ["toate", ...groups].map((group) =>
              h(
                "button",
                {
                  key: group,
                  className: groupFilter === group ? "selected" : "",
                  onClick: () => setGroupFilter(group),
                  "aria-pressed": groupFilter === group
                },
                group === "toate" ? "Toți" : group,
                h("span", null, athletes.filter((athlete) => matchesStatus(athlete) && (group === "toate" || athlete.group === group)).length)
              )
            )
          )
        ),
        h("span", { className: "athletes-v2-result-count" }, `${filtered.length} ${filtered.length === 1 ? "sportiv" : "sportivi"}`)
      ),
      filtered.length
        ? viewMode === "groups"
          ? groups
              .map((group) => ({ group, items: filtered.filter((athlete) => athlete.group === group) }))
              .filter(({ items }) => items.length)
              .map(({ group, items }) =>
                h(
                  "section",
                  { className: "athletes-v2-group", key: group },
                  h("div", { className: "athletes-v2-group-head" }, h("h2", null, group), h("span", null, `${items.length} ${items.length === 1 ? "sportiv" : "sportivi"}`)),
                  h(
                    "div",
                    { className: "athletes-v2-grid" },
                    items.map((athlete) =>
                      h(AthleteCard, {
                        key: athlete.id,
                        athlete,
                        trainings: effectiveTrainings,
                        fees,
                        onEdit: () => { setEditingId(athlete.id); setProfileId(null); setAdding(false); },
                        onProfile: () => openProfile(athlete.id),
                        onTaxes: () => openProfile(athlete.id)
                      })
                    )
                  )
                )
              )
          : birthYearGroups.map((birthYear) => {
              const items = filtered.filter((athlete) => birthYear === "unknown" ? !getBirthYear(athlete) : getBirthYear(athlete) === birthYear);
              const title = birthYear === "unknown" ? "An necompletat" : `Anul ${birthYear}`;

              return h(
                "section",
                { className: "athletes-v2-group athletes-v2-year-group", key: birthYear },
                h("div", { className: "athletes-v2-group-head" }, h("h2", null, title), h("span", null, `${items.length} ${items.length === 1 ? "sportiv" : "sportivi"}`)),
                h(
                  "div",
                  { className: "athletes-v2-year-list" },
                  items
                    .slice()
                    .sort((first, second) => athleteName(first).localeCompare(athleteName(second), "ro"))
                    .map((athlete) =>
                      h(
                        "button",
                        { key: athlete.id, type: "button", className: "athletes-v2-year-row", onClick: () => openProfile(athlete.id) },
                        h("strong", null, athleteName(athlete)),
                        h("span", null, athlete.group || "Fără grupă"),
                        h("small", null, "Deschide fișa →")
                      )
                    )
                )
              );
            })
        : h("div", { className: "empty-state" }, h("strong", null, "Nu există sportivi în filtrul curent."), h("p", null, "Schimbă indicatorul, categoria sau textul căutat."))
    );
  }

  window.AthletesView = AthletesViewV2;
  window.CSHeartComponents = {
    ...window.CSHeartComponents,
    AthletesView: AthletesViewV2
  };
})();
