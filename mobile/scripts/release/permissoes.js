// As permissões da release, uma a uma. Uma a mais ou a menos no aplicativo pronto para o comando: a mudança é
// revista aqui antes de chegar ao celular de alguém.
const DO_SISTEMA = [
  'android.permission.INTERNET', // falar com a API
  'android.permission.ACCESS_NETWORK_STATE', // dizer que está sem conexão
  'android.permission.ACCESS_WIFI_STATE', // idem, trazida pela mesma biblioteca
  'android.permission.CAMERA', // fotografar comprovante, pedida só no toque
  'android.permission.POST_NOTIFICATIONS', // mostrar avisos, pedida só no toque
  'android.permission.RECEIVE_BOOT_COMPLETED', // avisos depois de religar o aparelho
  'android.permission.WAKE_LOCK', // receber o aviso com a tela apagada
  'com.google.android.c2dm.permission.RECEIVE', // receber o aviso pelo Google
  'android.permission.USE_BIOMETRIC', // confirmar ações sensíveis (ADR-027)
  'android.permission.USE_FINGERPRINT', // idem, no Android 7 e 8
  'android.permission.DETECT_SCREEN_CAPTURE', // trazida pelo bloqueio de captura, no Android 14
]

// A última é do próprio aplicativo: fecha a outros apps os avisos internos dele.
const permissoesDaRelease = (pacote) => [
  ...DO_SISTEMA,
  `${pacote}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`,
]

module.exports = { permissoesDaRelease }
