<template>
  <q-page id="admin-help-page" padding>
    <h4>{{ $t('adminhelp.title') }}</h4>
    <p>{{ $t('adminhelp.intro') }}</p>
    <ul>
      <i18n-t keypath="adminhelp.camera" tag="li" scope="global">
        <template #link>
          <a href="https://photobooth-app.org/setup/configuration/camera_setup">{{ $t('adminhelp.camera_link') }}</a>
        </template>
      </i18n-t>
      <i18n-t keypath="adminhelp.extras" tag="li" scope="global">
        <template #link>
          <a href="https://photobooth-app.org/extras/">{{ $t('adminhelp.extras_link') }}</a>
        </template>
      </i18n-t>
      <i18n-t keypath="adminhelp.trouble" tag="li" scope="global">
        <template #link>
          <a href="https://photobooth-app.org/help/troubleshooting">{{ $t('adminhelp.trouble_link') }}</a>
        </template>
      </i18n-t>
      <i18n-t keypath="adminhelp.discussion" tag="li" scope="global">
        <template #link>
          <a href="https://github.com/photobooth-app/photobooth-app/discussions">{{ $t('adminhelp.discussion_link') }}</a>
        </template>
      </i18n-t>
    </ul>
  </q-page>
</template>

<script setup lang="ts"></script>
