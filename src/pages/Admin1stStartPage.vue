<template>
  <q-page id="admin-1ststart-page" padding>
    <h3>{{ $t('1st Start') }}</h3>
    <h4>{{ $t('admin1ststart.standalone_title') }}</h4>
    <p>{{ $t('admin1ststart.standalone_intro') }}</p>
    <ul>
      <li><a href="#/standalone/gallery" target="_blank">{{ $t('admin1ststart.standalone_gallery') }}</a></li>
      <li><a href="#/standalone/slideshow" target="_blank">{{ $t('admin1ststart.standalone_slideshow') }}</a></li>
      <li>
        <a href="#/standby/slideshow/random" target="_blank">{{ $t('admin1ststart.standby_slideshow') }}</a>
      </li>
    </ul>
    <h4>{{ $t('admin1ststart.api_title') }}</h4>
    <p>{{ $t('admin1ststart.api_intro') }}</p>
    <i18n-t keypath="admin1ststart.api_open" tag="p" scope="global">
      <template #link>
        <a href="/api/doc" target="_blank">{{ $t('admin1ststart.api_link') }}</a>
      </template>
    </i18n-t>
  </q-page>
</template>

<script setup lang="ts"></script>
