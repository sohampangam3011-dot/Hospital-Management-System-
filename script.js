"use strict";

// Demo storage: records remain in this browser between visits.
const STORAGE_KEY = "hospitalClinicalWorkflowDemo_v1";

function loadData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (!saved) return null;

        const data = JSON.parse(saved);

        if (!data || !Array.isArray(data.patients) ||
            !Array.isArray(data.appointments) ||
            !Array.isArray(data.workflow) ||
            !Array.isArray(data.beds)) {
            return null;
        }

        return data;
    } catch (error) {
        return null;
    }
}

const savedData = loadData();

let patients = savedData ? savedData.patients : [];
let appointments = savedData ? savedData.appointments : [];
let workflow = savedData ? savedData.workflow : [];
let beds = savedData && savedData.beds.length === 20
    ? savedData.beds
    : Array(20).fill(false);

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            patients,
            appointments,
            workflow,
            beds
        }));
    } catch (error) {
        alert("Unable to save browser data. Check your browser storage settings.");
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
        const replacements = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };
        return replacements[character];
    });
}

function nextPatientId() {
    const largest = patients.reduce((max, patient) => {
        const number = Number(String(patient.id).replace(/^P/, ""));
        return Number.isFinite(number) ? Math.max(max, number) : max;
    }, 0);

    return "P" + (largest + 1);
}

function getPatientName(id) {
    const patient = patients.find(item => item.id === id);
    return patient ? patient.name : "Deleted patient";
}

// Navigation
document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".nav-btn").forEach(item => {
            item.classList.remove("active");
        });

        document.querySelectorAll(".page").forEach(page => {
            page.classList.add("hidden");
        });

        button.classList.add("active");
        document.getElementById(button.dataset.page).classList.remove("hidden");
    });
});

// Patient dropdowns
function renderPatientOptions() {
    const appointmentSelect = document.getElementById("appointmentPatient");
    const workflowSelect = document.getElementById("workflowPatient");

    const previousAppointment = appointmentSelect.value;
    const previousWorkflow = workflowSelect.value;

    function fillSelect(select, previousValue) {
        select.replaceChildren();

        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = patients.length
            ? "Select a patient"
            : "Register a patient first";
        select.appendChild(placeholder);

        patients.forEach(patient => {
            const option = document.createElement("option");
            option.value = patient.id;
            option.textContent = patient.id + " - " + patient.name;
            select.appendChild(option);
        });

        if (patients.some(patient => patient.id === previousValue)) {
            select.value = previousValue;
        }
    }

    fillSelect(appointmentSelect, previousAppointment);
    fillSelect(workflowSelect, previousWorkflow);
}

// Patient registration
document.getElementById("patientForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = document.getElementById("patientName").value.trim();
    const age = Number(document.getElementById("patientAge").value);
    const department = document.getElementById("patientDepartment").value;

    if (!name || !Number.isInteger(age) || age < 0 || age > 120) {
        alert("Enter a valid patient name and age from 0 to 120.");
        return;
    }

    const patient = {
        id: nextPatientId(),
        name,
        age,
        department
    };

    patients.push(patient);
    workflow.push({
        patientId: patient.id,
        status: "Registered"
    });

    saveData();
    event.target.reset();
    renderAll();

    alert("Patient registered successfully. ID: " + patient.id);
});

function renderPatients() {
    const tbody = document.getElementById("patientRows");
    const search = document.getElementById("patientSearch")
        .value.trim().toLowerCase();

    const filtered = patients.filter(patient =>
        [patient.id, patient.name, patient.age, patient.department]
            .some(value => String(value).toLowerCase().includes(search))
    );

    tbody.innerHTML = filtered.map(patient => `
        <tr>
            <td>${escapeHTML(patient.id)}</td>
            <td>${escapeHTML(patient.name)}</td>
            <td>${escapeHTML(patient.age)}</td>
            <td>${escapeHTML(patient.department)}</td>
            <td>
                <button class="action-btn" data-delete-patient="${escapeHTML(patient.id)}">
                    Delete
                </button>
            </td>
        </tr>
    `).join("");

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="empty">No patients found.</td></tr>`;
    }

    tbody.querySelectorAll("[data-delete-patient]").forEach(button => {
        button.addEventListener("click", () => {
            const id = button.dataset.deletePatient;

            if (!confirm("Delete this patient and their related demo records?")) {
                return;
            }

            patients = patients.filter(patient => patient.id !== id);
            appointments = appointments.filter(item => item.patientId !== id);
            workflow = workflow.filter(item => item.patientId !== id);

            saveData();
            renderAll();
        });
    });

    const recent = document.getElementById("recentPatients");
    const latestPatients = [...patients].reverse().slice(0, 5);

    recent.innerHTML = latestPatients.map(patient => `
        <tr>
            <td>${escapeHTML(patient.id)}</td>
            <td>${escapeHTML(patient.name)}</td>
            <td>${escapeHTML(patient.age)}</td>
            <td>${escapeHTML(patient.department)}</td>
        </tr>
    `).join("");

    if (!latestPatients.length) {
        recent.innerHTML = `<tr><td colspan="4" class="empty">No patients registered yet.</td></tr>`;
    }
}

document.getElementById("patientSearch").addEventListener("input", renderPatients);

// Appointment scheduling
document.getElementById("appointmentForm").addEventListener("submit", event => {
    event.preventDefault();

    const patientId = document.getElementById("appointmentPatient").value;
    const doctor = document.getElementById("appointmentDoctor").value.trim();
    const date = document.getElementById("appointmentDate").value;
    const time = document.getElementById("appointmentTime").value;

    if (!patientId || !patients.some(patient => patient.id === patientId)) {
        alert("Please register and select a patient first.");
        return;
    }

    if (!doctor || !date || !time) {
        alert("Complete all appointment fields.");
        return;
    }

    const doctorBusy = appointments.some(item =>
        item.doctor.toLowerCase() === doctor.toLowerCase() &&
        item.date === date &&
        item.time === time
    );

    if (doctorBusy) {
        alert("This doctor already has an appointment at that date and time.");
        return;
    }

    appointments.push({
        id: "A" + Date.now() + Math.random().toString(36).slice(2, 6),
        patientId,
        doctor,
        date,
        time
    });

    saveData();
    event.target.reset();
    setDefaultDate();
    renderAll();

    alert("Appointment booked successfully.");
});

function renderAppointments() {
    const tbody = document.getElementById("appointmentRows");

    const sorted = [...appointments].sort((a, b) =>
        (a.date + a.time).localeCompare(b.date + b.time)
    );

    tbody.innerHTML = sorted.map(item => `
        <tr>
            <td>${escapeHTML(item.patientId)} - ${escapeHTML(getPatientName(item.patientId))}</td>
            <td>${escapeHTML(item.doctor)}</td>
            <td>${escapeHTML(item.date)}</td>
            <td>${escapeHTML(item.time)}</td>
            <td>
                <button class="action-btn" data-delete-appointment="${escapeHTML(item.id)}">
                    Cancel
                </button>
            </td>
        </tr>
    `).join("");

    if (!sorted.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="empty">No appointments booked.</td></tr>`;
    }

    tbody.querySelectorAll("[data-delete-appointment]").forEach(button => {
        button.addEventListener("click", () => {
            appointments = appointments.filter(item =>
                item.id !== button.dataset.deleteAppointment
            );
            saveData();
            renderAll();
        });
    });
}

// Clinical workflow
document.getElementById("workflowForm").addEventListener("submit", event => {
    event.preventDefault();

    const patientId = document.getElementById("workflowPatient").value;
    const status = document.getElementById("workflowStatus").value;

    if (!patientId || !patients.some(patient => patient.id === patientId)) {
        alert("Please register and select a patient first.");
        return;
    }

    const existing = workflow.find(item => item.patientId === patientId);

    if (existing) {
        existing.status = status;
    } else {
        workflow.push({ patientId, status });
    }

    saveData();
    renderAll();
    alert("Clinical workflow status updated.");
});

function renderWorkflow() {
    const tbody = document.getElementById("workflowRows");

    tbody.innerHTML = workflow.map(item => `
        <tr>
            <td>${escapeHTML(item.patientId)}</td>
            <td>${escapeHTML(getPatientName(item.patientId))}</td>
            <td><span class="status-tag">${escapeHTML(item.status)}</span></td>
        </tr>
    `).join("");

    if (!workflow.length) {
        tbody.innerHTML = `<tr><td colspan="3" class="empty">No workflow records.</td></tr>`;
    }
}

// Bed management
function renderBeds() {
    const grid = document.getElementById("bedGrid");

    grid.innerHTML = beds.map((occupied, index) => `
        <button
            type="button"
            class="bed ${occupied ? "occupied" : "available"}"
            data-bed="${index}"
            aria-pressed="${occupied}">
            Bed ${index + 1}<br>
            ${occupied ? "Occupied — click to release" : "Available — click to allocate"}
        </button>
    `).join("");

    grid.querySelectorAll("[data-bed]").forEach(button => {
        button.addEventListener("click", () => {
            const index = Number(button.dataset.bed);
            beds[index] = !beds[index];

            saveData();
            renderBeds();
            renderDashboard();
        });
    });
}

// Billing calculator
document.getElementById("billingForm").addEventListener("submit", event => {
    event.preventDefault();

    const ids = ["billConsultation", "billTests", "billMedicine"];
    const values = ids.map(id => Number(document.getElementById(id).value));

    if (values.some(value => !Number.isFinite(value) || value < 0)) {
        alert("Enter valid non-negative billing amounts.");
        return;
    }

    const total = values.reduce((sum, value) => sum + value, 0);

    document.getElementById("billResult").textContent =
        "Total: " + total.toLocaleString("en-IN", {
            style: "currency",
            currency: "INR"
        });
});

// Dashboard
function renderDashboard() {
    document.getElementById("totalPatients").textContent = patients.length;
    document.getElementById("totalAppointments").textContent = appointments.length;

    const waiting = workflow.filter(item => item.status === "Waiting").length;
    document.getElementById("waitingPatients").textContent = waiting;

    const occupied = beds.filter(Boolean).length;
    document.getElementById("occupiedBeds").textContent = occupied + " / " + beds.length;
}

function setDefaultDate() {
    const dateInput = document.getElementById("appointmentDate");

    if (!dateInput.value) {
        const now = new Date();
        const localDate = new Date(
            now.getTime() - now.getTimezoneOffset() * 60000
        ).toISOString().slice(0, 10);

        dateInput.value = localDate;
        dateInput.min = localDate;
    }
}

function renderAll() {
    renderPatientOptions();
    renderPatients();
    renderAppointments();
    renderWorkflow();
    renderBeds();
    renderDashboard();
}

setDefaultDate();
renderAll();