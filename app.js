const BASE_URL =
  "https://labor-class-rally.catbird1212.chatgpt.site";

const $ = (id) => document.getElementById(id);

// 자동차 이미지
$("car1").src = `${BASE_URL}/k1.png`;
$("car2").src = `${BASE_URL}/k0.png`;
$("car3").src = `${BASE_URL}/k2.png`;

// 교사 수업방
$("teacher").href = `${BASE_URL}/teacher`;

// 혼자 연습하기
$("practice").href = `${BASE_URL}/practice`;

// 퀴즈 모드
$("light").href = `${BASE_URL}/light`;

// 숫자만 입력
$("code").addEventListener("input", (event) => {
  event.target.value = event.target.value
    .replace(/[^0-9]/g, "")
    .slice(0, 6);
});

// 수업 참여
$("joinForm").addEventListener("submit", (event) => {
  event.preventDefault();

  const code = $("code").value.trim();

  if (!/^\d{6}$/.test(code)) {
    alert("수업 코드 6자리를 입력하세요.");
    return;
  }

  window.location.href =
    `${BASE_URL}/?code=${encodeURIComponent(code)}`;
});
