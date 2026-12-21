const code = document.getElementById("code");

// 수업 코드 숫자 6자리 제한
code.addEventListener("input", () => {

  code.value = code.value
    .replace(/[^0-9]/g, "")
    .slice(0, 6);

});

// URL에 수업 코드가 있으면 자동 입력
const savedCode = new URLSearchParams(
  location.search
).get("code");

if (/^[0-9]{6}$/.test(savedCode)) {

  code.value = savedCode;

}
