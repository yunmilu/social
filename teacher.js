const code = document.querySelector("#code");
const link = document.querySelector("#url");
const copy = document.querySelector("#copy");
const preview = document.querySelector("#preview");
const message = document.querySelector("#status");

// 학생 참여 링크 생성
function updateLink() {

  code.value = code.value
    .replace(/[^0-9]/g, "")
    .slice(0, 6);

  const valid = code.value.length === 6;

  const url = new URL(
    "./index.html",
    location.href
  );

  url.searchParams.set("code", code.value);

  link.value = valid ? url.href : "";

  copy.disabled = !valid;

  preview.hidden = !valid;

  preview.href = link.value;

  message.textContent = valid
    ? ""
    : "코드 6자리를 입력해 주세요.";
}

// 수업 코드 입력 감지
code.addEventListener("input", updateLink);

// 학생 참여 링크 복사
copy.addEventListener("click", async () => {

  try {

    await navigator.clipboard.writeText(
      link.value
    );

    message.textContent =
      "복사했어요. 학생들에게 링크를 보내세요.";

  } catch {

    link.focus();
    link.select();

    message.textContent =
      "선택된 주소를 직접 복사해 주세요.";

  }

});

// 초기 실행
updateLink();
