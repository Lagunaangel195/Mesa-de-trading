# Mesa de trading

App de trading para el móvil y el ordenador: gráficos y noticias en vivo de TradingView, señales con entrada, stop y objetivos comprobadas en el historial, bitácora, gestión de riesgo y avisos al celular.

**Abrir la app:** https://lagunaangel195.github.io/Mesa-de-trading/

## Instalarla en el móvil

- **iPhone:** abre el enlace en **Safari** → botón Compartir → **Añadir a pantalla de inicio**.
- **Android:** abre el enlace en **Chrome** → menú ⋮ → **Instalar aplicación**.

## Avisos de señales al celular (24 horas)

El vigilante (`alerts/scan.mjs`) se ejecuta solo cada 15 minutos con GitHub Actions y usa el mismo motor que la app (`engine.js`). Cuando hay una **señal confirmada** en la última vela cerrada, envía un aviso por ntfy. No repite avisos.

Para activarlo solo falta un paso:

1. Instala **ntfy** en el celular (App Store o Google Play).
2. En la app: **Señales → Avisos en el celular → Crear mi canal**. Suscríbete a ese canal en ntfy y pulsa **Enviar aviso de prueba**.
3. En este repositorio: **Settings → Secrets and variables → Actions → New repository secret**:
   - Nombre `NTFY_TOPIC`, valor: el nombre de tu canal.
   - Opcional: nombre `TWELVE_DATA_KEY`, valor: tu clave de Twelve Data, si quieres vigilar acciones, ETF, divisas u oro.
4. **Actions → Avisos de señales → Run workflow** para probar. Te llegará un aviso de prueba.

### En iPhone: avisos que abren la app (no Safari)

Los avisos de ntfy se abren en Safari. Para que al tocarlos se abra Mesa de trading (iOS 16.4 o posterior):

1. Abre Mesa de trading **desde su icono** de la pantalla de inicio.
2. **Señales → Activar avisos de la app** → Permitir → **Copiar código**.
3. Aquí: **Settings → Secrets and variables → Actions → New repository secret**, nombre `PUSH_SUB`, valor: el código copiado.
4. **Actions → Avisos de señales → Run workflow** para probar.

Si vuelves a pulsar «Activar», el código cambia y hay que actualizar el secreto `PUSH_SUB`. Puedes usar `PUSH_SUB` y `NTFY_TOPIC` a la vez, o solo uno de los dos.

### Qué vigila

Se cambia en `alerts/config.json`:

```json
{
 "watchlist": ["BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSDT", "BNBUSDT"],
 "intervals": ["1h"]
}
```

- Las criptomonedas (Binance) no necesitan clave.
- Para acciones o divisas escribe `AAPL`, `NASDAQ:TSLA`, `SPY`, `EURUSD`, `XAUUSD`… y añade el secreto `TWELVE_DATA_KEY`. El plan gratuito da para unos 3 símbolos en `1h`.
- Temporalidades posibles: `5m`, `15m`, `1h`, `4h`, `1d`.

## A tener en cuenta

- GitHub puede retrasar unos minutos las ejecuciones programadas.
- Si el repositorio pasa 60 días sin cambios, GitHub pausa el vigilante: entra en **Actions** y reactívalo.
- «Confirmada» quiere decir que se cumplen las reglas y que la regla ganó de media en el historial de ese símbolo. No garantiza ganancias: usa siempre el stop y el tamaño de la pestaña Riesgo. No es asesoramiento financiero.
