
/* КОНФИГУРАЦИЯ */

const PRELOADER_WAITING_TIME = 1200;
const CARDS_ON_PAGE = 5;

const BASE_URL = 'https://v-content.practicum-team.ru';

const API_URL = `${BASE_URL}/api/videos`;

/* ЭЛЕМЕНТЫ СТРАНИЦЫ */

const cardsList = document.querySelector('.content__list');

const cardsContainer = document.querySelector(
  '.content__list-container'
);

const videoContainer = document.querySelector(
  '.result__video-container'
);

const videoElement = document.querySelector('.result__video');

const form = document.querySelector('.search-form');

/* ШАБЛОНЫ */

const cardTemplate = document.querySelector(
  '.cards-list-item-template'
);

const preloaderTemplate = document.querySelector(
  '.preloader-template'
);

const errorTemplate = document.querySelector(
  '.error-template'
);

const moreButtonTemplate = document.querySelector(
  '.more-button-template'
);

/* СОСТОЯНИЕ ПРИЛОЖЕНИЯ */

let cardsOnPageState = [];

let currentRequestId = 0;

/* ПЕРВОНАЧАЛЬНАЯ ЗАГРУЗКА */

showPreloader(preloaderTemplate, videoContainer);
showPreloader(preloaderTemplate, cardsContainer);

mainMechanics(createRequestUrl());

/* ПОИСК */

form.addEventListener('submit', (event) => {
  event.preventDefault();

  currentRequestId += 1;

  removePreloader(videoContainer);
  removePreloader(cardsContainer);

  removeError(videoContainer);

  cardsList.replaceChildren();

  removeMoreButton();

  cardsOnPageState = [];

  videoElement.removeAttribute('src');
  videoElement.removeAttribute('poster');

  videoElement.load();

  showPreloader(preloaderTemplate, videoContainer);
  showPreloader(preloaderTemplate, cardsContainer);

  const requestUrl = createRequestUrl();

  mainMechanics(requestUrl);
});

/* ФОРМИРОВАНИЕ URL ЗАПРОСА */

function createRequestUrl(page = 1) {
  const formData = serializeFormData(form);

  const params = new URLSearchParams();

  params.append(
    'pagination[pageSize]',
    CARDS_ON_PAGE
  );

  params.append('pagination[page]', page);

  if (formData.city) {
    params.append(
      'filters[city][$containsi]',
      formData.city
    );
  }

  formData.timeArray.forEach((time) => {
    params.append(
      'filters[time_of_day][$eqi]',
      time
    );
  });

  return `${API_URL}?${params.toString()}`;
}

/* ПОЛУЧЕНИЕ ДАННЫХ ФОРМЫ */

function serializeFormData(formElement) {
  const cityInput = formElement.querySelector(
    'input[name="city"]'
  );

  const checkboxes = formElement.querySelectorAll(
    'input[name="time"]'
  );

  const checkedValues = [];

  checkboxes.forEach((checkbox) => {
    if (checkbox.checked) {
      checkedValues.push(checkbox.value);
    }
  });

  return {
    city: cityInput.value.trim(),
    timeArray: checkedValues,
  };
}

/* ОСНОВНАЯ ЛОГИКА */

async function mainMechanics(requestUrl) {
  const requestId = currentRequestId;

  try {
    const response = await fetch(requestUrl);

    if (!response.ok) {
      throw new Error('network-error');
    }

    const data = await response.json();

    if (requestId !== currentRequestId) {
      return;
    }

    if (!data.results || data.results.length === 0) {
      throw new Error('not-found');
    }

    cardsOnPageState = data.results;

    appendCards({
      baseUrl: BASE_URL,
      dataArray: data.results,
      cardTemplate,
      container: cardsList,
    });

    const firstVideo = data.results[0];

    await setVideo({
      video: videoElement,
      baseUrl: BASE_URL,
      videoUrl: firstVideo.video.url,
      posterUrl: firstVideo.poster.url,
    });

    if (requestId !== currentRequestId) {
      return;
    }

    await delay(PRELOADER_WAITING_TIME);

    if (requestId !== currentRequestId) {
      return;
    }

    removePreloader(videoContainer);
    removePreloader(cardsContainer);

    const firstCard = cardsList.querySelector(
      '.content__card-link'
    );

    if (firstCard) {
      firstCard.classList.add(
        'content__card-link_current'
      );
    }

    chooseCurrentVideo();

    showMoreCards(data);

  } catch (error) {
    if (requestId !== currentRequestId) {
      return;
    }

    if (error.message === 'not-found') {
      showError(
        videoContainer,
        errorTemplate,
        'Нет подходящих видео =('
      );
    } else {
      showError(
        videoContainer,
        errorTemplate,
        'Ошибка получения данных :('
      );

      console.error(
        'Ошибка загрузки видеороликов:',
        error
      );
    }

  } finally {
    if (requestId === currentRequestId) {
      removePreloader(videoContainer);
      removePreloader(cardsContainer);
    }
  }
}

/* ДОБАВЛЕНИЕ КАРТОЧЕК */

function appendCards({
  baseUrl,
  dataArray,
  cardTemplate,
  container,
}) {
  dataArray.forEach((videoData) => {
    const card = cardTemplate.content.cloneNode(true);

    const cardLink = card.querySelector(
      '.content__card-link'
    );

    const cardTitle = card.querySelector(
      '.content__video-card-title'
    );

    const cardDescription = card.querySelector(
      '.content__video-card-description'
    );

    const cardImage = card.querySelector(
      '.content__video-card-thumbnail'
    );

    cardLink.dataset.videoId = videoData.id;

    cardTitle.textContent = videoData.city;

    cardDescription.textContent =
      videoData.description;

    cardImage.src = `${baseUrl}${videoData.thumbnail.url}`;

    cardImage.alt = videoData.description;

    container.append(card);
  });
}

/* УСТАНОВКА ВИДЕО */

function setVideo({
  video,
  baseUrl,
  videoUrl,
  posterUrl,
}) {
  return new Promise((resolve) => {
    let isFinished = false;

    const finishLoading = () => {
      if (isFinished) {
        return;
      }

      isFinished = true;

      video.removeEventListener(
        'canplay',
        finishLoading
      );

      video.removeEventListener(
        'error',
        finishLoading
      );

      clearTimeout(timeoutId);

      resolve();
    };

    const timeoutId = setTimeout(
      finishLoading,
      10000
    );

    video.addEventListener(
      'canplay',
      finishLoading
    );

    video.addEventListener(
      'error',
      finishLoading
    );

    video.src = `${baseUrl}${videoUrl}`;

    video.poster = `${baseUrl}${posterUrl}`;

    video.load();
  });
}

/* ПЕРЕКЛЮЧЕНИЕ ВИДЕО */

function chooseCurrentVideo() {
  const cardLinks = cardsList.querySelectorAll(
    '.content__card-link'
  );

  cardLinks.forEach((cardLink) => {
    cardLink.addEventListener('click', async (event) => {
      event.preventDefault();

      const selectedVideo = cardsOnPageState.find(
        (videoData) => {
          return String(videoData.id) ===
            cardLink.dataset.videoId;
        }
      );

      if (!selectedVideo) {
        return;
      }

      cardLinks.forEach((link) => {
        link.classList.remove(
          'content__card-link_current'
        );
      });

      cardLink.classList.add(
        'content__card-link_current'
      );

      removePreloader(videoContainer);

      showPreloader(
        preloaderTemplate,
        videoContainer
      );

      await setVideo({
        video: videoElement,
        baseUrl: BASE_URL,
        videoUrl: selectedVideo.video.url,
        posterUrl: selectedVideo.poster.url,
      });

      await delay(PRELOADER_WAITING_TIME);

      removePreloader(videoContainer);
    });
  });
}

/* ДОБАВЛЕНИЕ ДОПОЛНИТЕЛЬНЫХ КАРТОЧЕК */

function showMoreCards(data) {
  const pagination = data.pagination;

  if (
    !pagination ||
    pagination.page >= pagination.pageCount
  ) {
    return;
  }

  const button = moreButtonTemplate.content.cloneNode(true);

  cardsContainer.append(button);

  const moreButton = cardsContainer.querySelector(
    '.more-button'
  );

  moreButton.addEventListener('click', async () => {
    moreButton.disabled = true;

    const nextPage = pagination.page + 1;

    const nextPageUrl = createRequestUrl(nextPage);

    try {
      const response = await fetch(nextPageUrl);

      if (!response.ok) {
        throw new Error('network-error');
      }

      const nextData = await response.json();

      if (!nextData.results) {
        throw new Error('invalid-data');
      }

      moreButton.remove();

      cardsOnPageState = cardsOnPageState.concat(
        nextData.results
      );

      appendCards({
        baseUrl: BASE_URL,
        dataArray: nextData.results,
        cardTemplate,
        container: cardsList,
      });

      chooseCurrentVideo();

      showMoreCards(nextData);

    } catch (error) {
      moreButton.disabled = false;

      console.error(
        'Не удалось загрузить дополнительные видео:',
        error
      );
    }
  });
}

/* ПОКАЗ ОШИБКИ */

function showError(container, template, message) {
  removeError(container);

  const errorNode = template.content.cloneNode(true);

  const errorTitle = errorNode.querySelector(
    '.error__title'
  );

  errorTitle.textContent = message;

  container.append(errorNode);
}

/* УДАЛЕНИЕ ОШИБКИ */

function removeError(container) {
  const error = container.querySelector('.error');

  if (error) {
    error.remove();
  }
}

/* ПОКАЗ ПРЕЛОАДЕРА */

function showPreloader(template, parent) {
  removePreloader(parent);

  const preloader = template.content.cloneNode(true);

  parent.append(preloader);
}

/* УДАЛЕНИЕ ПРЕЛОАДЕРА */

function removePreloader(parent) {
  const preloader = parent.querySelector('.preloader');

  if (preloader) {
    preloader.remove();
  }
}

/* УДАЛЕНИЕ КНОПКИ */

function removeMoreButton() {
  const button = cardsContainer.querySelector(
    '.more-button'
  );

  if (button) {
    button.remove();
  }
}

/* ЗАДЕРЖКА */

function delay(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}
