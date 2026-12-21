
let students = JSON.parse(
  localStorage.getItem("raceStudents") || "[]"
);

function save() {
  localStorage.setItem(
    "raceStudents",
    JSON.stringify(students)
  );
}

function addStudent() {
  const input = document.getElementById("studentName");
  const name = input.value.trim();

  if (!name) {
    alert("학생 이름을 입력하세요.");
    return;
  }

  students.push({
    id: Date.now(),
    name,
    score: 0
  });

  input.value = "";
  save();
  render();
}

function addScore() {
  const id = Number(
    document.getElementById("studentSelect").value
  );

  const points = Number(
    document.getElementById("scoreInput").value
  );

  const student = students.find(s => s.id === id);

  if (!student || !Number.isFinite(points) || points <= 0) {
    alert("학생과 올바른 점수를 선택하세요.");
    return;
  }

  student.score += points;

  document.getElementById("scoreInput").value = "";

  save();
  render();
}

function deleteStudent(id) {
  if (!confirm("이 학생을 삭제할까요?")) return;

  students = students.filter(s => s.id !== id);
  save();
  render();
}

function showPage(page) {
  document.getElementById("teacher").hidden =
    page !== "teacher";

  document.getElementById("ranking").hidden =
    page !== "ranking";

  render();
}

function render() {
  const list = document.getElementById("studentList");
  const select = document.getElementById("studentSelect");
  const ranking = document.getElementById("rankingList");

  list.innerHTML = "";
  select.innerHTML = "";
  ranking.innerHTML = "";

  students.forEach(student => {
    const item = document.createElement("div");
    item.className = "student";

    const name = document.createElement("span");
    name.textContent =
      `${student.name} · ${student.score}점`;

    const remove = document.createElement("button");
    remove.textContent = "삭제";
    remove.onclick = () => deleteStudent(student.id);

    item.append(name, remove);
    list.appendChild(item);

    const option = document.createElement("option");
    option.value = student.id;
    option.textContent = student.name;
    select.appendChild(option);
  });

  [...students]
    .sort((a, b) => b.score - a.score)
    .forEach((student, index) => {
      const item = document.createElement("div");
      item.className = "rank";

      const name = document.createElement("span");
      name.textContent =
        `${index + 1}위  ${student.name}`;

      const score = document.createElement("strong");
      score.textContent = `${student.score}점`;

      item.append(name, score);
      ranking.appendChild(item);
    });
}

render();
