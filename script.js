function openChat() {
  const home = document.getElementById("home");
  const info = document.getElementById("info");
  const chatBox = document.getElementById("chatBox");
  const chat = document.getElementById("chat");

  if (home) home.style.display = "none";
  if (info) info.style.display = "none";
  if (chatBox) chatBox.style.display = "block";

  if (chat && !chat.dataset.welcomeShown) {
    appendMessage("ai", "مرحبا، انا مساعد OrgEnergy AI. اسالني عن الطاقة التنظيمية وتحسين الاداء داخل بيئة العمل.");
    chat.dataset.welcomeShown = "true";
  }
}

function appendMessage(type, text) {
  const chat = document.getElementById("chat");
  if (!chat) return;

  const message = document.createElement("div");
  message.className = `msg ${type}`;
  message.textContent = type === "user" ? `👤 ${text}` : `🤖 ${text}`;
  chat.appendChild(message);
  chat.scrollTop = chat.scrollHeight;
}

function getLocalReply(message) {
  const msg = message.trim().toLowerCase();

  if (msg.includes("طاقة") || msg.includes("energy")) {
    return "الطاقة التنظيمية هي مستوى الحماس والتركيز والقدرة على الانجاز داخل بيئة العمل.";
  }

  if (msg.includes("تحسين") || msg.includes("تطوير") || msg.includes("performance")) {
    return "لتحسين الاداء: وزع المهام بوضوح، راقب الارهاق، وامنح الفريق تغذية راجعة منتظمة.";
  }

  if (msg.includes("ارهاق") || msg.includes("ضغط") || msg.includes("burnout")) {
    return "من مؤشرات الارهاق: انخفاض التركيز، بطء الانجاز، كثرة الاخطاء، وضعف التفاعل داخل الفريق.";
  }

  if (msg.includes("موظف") || msg.includes("فريق") || msg.includes("team")) {
    return "يمكن تقييم الفريق عبر الحماس، الالتزام، جودة الانجاز، سرعة التنفيذ، والتعاون بين الاعضاء.";
  }

  return "تعذر الوصول الى الخادم حاليا. تأكد من تشغيل السيرفر المحلي ثم حاول مرة اخرى.";
}

async function getApiReply(message) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ message })
  });

  const data = await response.json();

  if (!response.ok) {
    const apiError = data?.error || `Server request failed with status ${response.status}`;
    throw new Error(apiError);
  }

  if (!data?.reply) {
    throw new Error("Empty model response");
  }

  return data.reply;
}

async function sendMessage() {
  const input = document.getElementById("msg");
  if (!input) return;

  const msg = input.value.trim();
  if (!msg) return;

  appendMessage("user", msg);
  input.value = "";

  try {
    const apiReply = await getApiReply(msg);
    appendMessage("ai", apiReply);
  } catch (error) {
    appendMessage("ai", getLocalReply(msg));
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("msg");

  if (!input) return;

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      sendMessage();
    }
  });
});
