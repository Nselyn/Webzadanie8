/*jslint browser */

"use strict";

const STORAGE_KEY = "feedbackForm";
const FORM_HASH = "#feedback";
const TEXT_FIELDS = ["name", "email", "phone", "organization", "message"];

// Значения полей формы одним объектом
function readFields(form) {
    const fields = {};

    TEXT_FIELDS.forEach(function (fieldName) {
        fields[fieldName] = form.elements[fieldName].value;
    });
    fields.consent = form.elements.consent.checked;

    return fields;
}

// LocalStorage может быть недоступен (приватный режим, запрет) - не падаем
function saveFields(form) {
    try {
        window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(readFields(form))
        );
        return true;
    } catch (ignore) {
        return false;
    }
}

function clearSavedFields() {
    try {
        window.localStorage.removeItem(STORAGE_KEY);
        return true;
    } catch (ignore) {
        return false;
    }
}

function restoreFields(form) {
    let saved = null;

    try {
        saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    } catch (ignore) {
        saved = null;
    }

    if (!saved) {
        return;
    }

    TEXT_FIELDS.forEach(function (fieldName) {
        if (typeof saved[fieldName] === "string") {
            form.elements[fieldName].value = saved[fieldName];
        }
    });
    form.elements.consent.checked = (saved.consent === true);
}

function initFeedback() {
    const popup = document.getElementById("popup");
    const openButton = document.getElementById("open-button");
    const closeButton = document.getElementById("close-button");
    const form = document.getElementById("feedback-form");
    const submitButton = document.getElementById("submit-button");
    const status = document.getElementById("status");

    function showStatus(text, isError) {
        status.textContent = text;
        status.className = (
            isError
            ? "status error"
            : "status ok"
        );
    }

    // Показать или скрыть попап в соответствии с адресом страницы
    function syncWithUrl() {
        if (window.location.hash === FORM_HASH) {
            if (!popup.open) {
                popup.showModal();
            }
        } else if (popup.open) {
            popup.close();
        }
    }

    // Открытие: меняем URL через History API и показываем форму
    function openPopup() {
        showStatus("", false);
        if (window.location.hash !== FORM_HASH) {
            window.history.pushState({"popup": true}, "", FORM_HASH);
        }
        syncWithUrl();
    }

    // Любое закрытие попапа (крестик, Esc, фон) приводит сюда:
    // возвращаем адрес страницы назад.
    function onPopupClosed() {
        if (window.location.hash !== FORM_HASH) {
            return;
        }
        if (window.history.state && window.history.state.popup) {
            window.history.back();
        } else {
            window.history.replaceState(
                null,
                "",
                window.location.pathname + window.location.search
            );
        }
    }

    async function sendForm() {
        submitButton.disabled = true;
        showStatus("Отправка...", false);

        try {
            const response = await fetch(form.action, {
                "method": "POST",
                "headers": {
                    "Accept": "application/json",
                    "Content-Type": "application/json"
                },
                "body": JSON.stringify(readFields(form))
            });
            const result = await response.json();

            if (response.ok && result.code === 200) {
                clearSavedFields();
                form.reset();
                showStatus("Спасибо! Сообщение отправлено.", false);
            } else {
                showStatus(
                    "Ошибка отправки: " + (
                        result.message || "сервер отклонил форму."
                    ),
                    true
                );
            }
        } catch (ignore) {
            showStatus(
                "Не удалось отправить форму. Проверьте интернет " +
                "и попробуйте ещё раз.",
                true
            );
        } finally {
            submitButton.disabled = false;
        }
    }

    openButton.addEventListener("click", openPopup);

    closeButton.addEventListener("click", function () {
        popup.close();
    });

    // Клик по затемненному фону (целью клика становится сам dialog)
    popup.addEventListener("click", function (event) {
        if (event.target === popup) {
            popup.close();
        }
    });

    popup.addEventListener("close", onPopupClosed);

    // Кнопки «Назад» / «Вперед» в браузере
    window.addEventListener("popstate", syncWithUrl);

    // Сохраняем введенное при каждом изменении
    form.addEventListener("input", function () {
        saveFields(form);
    });

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        sendForm();
    });

    restoreFields(form);
    syncWithUrl();
}

document.addEventListener("DOMContentLoaded", initFeedback);
