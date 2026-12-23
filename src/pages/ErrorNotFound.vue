<template>
  <!-- 404 page: the self-timer counts down, the flash fires and nobody is in the picture -->
  <div class="not-found fullscreen column items-center text-white text-center q-pa-md scroll">
    <div class="not-found__content column items-center">
      <div class="not-found__viewfinder">
        <div class="not-found__countdown" aria-hidden="true">
          <span v-for="digit in [3, 2, 1]" :key="digit">{{ digit }}</span>
        </div>

        <div class="not-found__shot not-found__reveal">
          <div class="not-found__silhouette">?</div>
          <div class="not-found__code">404</div>
        </div>
      </div>

      <div class="not-found__reveal">
        <h1 class="text-h4 text-weight-bold">{{ $t('TITLE_PAGE_NOT_FOUND') }}</h1>
        <p class="text-subtitle1 text-grey-5">{{ $t('MSG_PAGE_NOT_FOUND') }}</p>
      </div>

      <q-btn class="q-mt-md q-px-lg" color="primary" size="xl" rounded no-caps unelevated to="/">
        <q-icon left name="sym_o_home" />
        <div>{{ $t('BTN_LABEL_BACK_TO_START') }}</div>
      </q-btn>
    </div>

    <div class="not-found__flash fixed-full" aria-hidden="true"></div>
  </div>
</template>

<script setup lang="ts"></script>

<style lang="scss" scoped>
$step: 0.7s;
$flash-at: $step * 3;

.not-found {
  background: $dark-page;

  // centers the content but keeps the top reachable if the screen is too low and it has to scroll
  &__content {
    margin: auto 0;
    max-width: 36rem;
  }

  &__viewfinder {
    --corner: 3px solid white;
    position: relative;
    width: min(80vw, 60vh, 30rem);
    aspect-ratio: 3 / 2;
    background:
      linear-gradient(to right, white, white) top left / 2.5rem 3px,
      linear-gradient(to bottom, white, white) top left / 3px 2.5rem,
      linear-gradient(to right, white, white) top right / 2.5rem 3px,
      linear-gradient(to bottom, white, white) top right / 3px 2.5rem,
      linear-gradient(to right, white, white) bottom left / 2.5rem 3px,
      linear-gradient(to bottom, white, white) bottom left / 3px 2.5rem,
      linear-gradient(to right, white, white) bottom right / 2.5rem 3px,
      linear-gradient(to bottom, white, white) bottom right / 3px 2.5rem;
    background-repeat: no-repeat;
  }

  &__countdown span,
  &__shot {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  &__countdown span {
    font-size: min(30vw, 24vh, 11rem);
    font-weight: 700;
    opacity: 0;
    animation: not-found-digit $step ease-out both;

    &:nth-child(2) {
      animation-delay: $step;
    }

    &:nth-child(3) {
      animation-delay: $step * 2;
    }
  }

  // the empty spot where somebody should be standing
  &__silhouette {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 30%;
    height: 56%;
    border: 3px dashed $info;
    border-radius: 999px;
    font-size: min(12vw, 9vh, 4rem);
    color: $info;
  }

  &__code {
    margin-top: 0.5rem;
    font-size: 1.5rem;
    font-weight: 700;
    letter-spacing: 0.3em;
    // compensate the spacing after the last letter
    text-indent: 0.3em;
  }

  &__reveal {
    animation: not-found-reveal 0.4s ease-out $flash-at both;
  }

  &__flash {
    background: white;
    opacity: 0;
    pointer-events: none;
    animation: not-found-flash 0.8s ease-out $flash-at;
  }
}

@keyframes not-found-digit {
  0% {
    opacity: 0;
    transform: scale(1.4);
  }
  20%,
  80% {
    opacity: 1;
    transform: scale(1);
  }
  100% {
    opacity: 0;
  }
}

@keyframes not-found-reveal {
  from {
    opacity: 0;
  }
}

@keyframes not-found-flash {
  10% {
    opacity: 1;
  }
}

// no countdown and no flash, show the result right away
@media (prefers-reduced-motion: reduce) {
  .not-found__countdown,
  .not-found__flash {
    display: none;
  }

  .not-found__reveal {
    animation: none;
  }
}
</style>
