
const notice = document.getElementById("notice");
const button = document.getElementById("analyseBtn");
const result = document.getElementById("result");

button.addEventListener("click", function () {

    const announcement = notice.value.trim();

    if (announcement === "") {
        result.textContent = "Please enter an announcement.";
        return;
    }

    result.textContent =
        "Announcement received:\n" + announcement;

});
