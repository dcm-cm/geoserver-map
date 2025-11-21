# GeoWebCache Integration Guide

## Visão Geral
O GeoWebCache é um sistema de cache de tiles integrado ao GeoServer que melhora drasticamente a performance do WMS.

## Endpoints Disponíveis

### 1. WMS-C (WMS com Cache)
```
/geoserver/gwc/service/wms?
  service=WMS&
  version=1.1.1&
  request=GetMap&
  layers=geo_data_base:alerts&
  format=image/png&
  tiled=true  // Parâmetro importante!
```

### 2. TMS (Tile Map Service)
```
/geoserver/gwc/service/tms/1.0.0/geo_data_base:alerts@EPSG:4326@png/{z}/{x}/{y}.png
```

### 3. WMTS (Web Map Tile Service)
```
/geoserver/gwc/service/wmts?
  service=WMTS&
  version=1.0.0&
  request=GetTile&
  layer=geo_data_base:alerts&
  style=&
  format=image/png&
  tilematrixset=EPSG:4326&
  tilematrix=EPSG:4326:{z}&
  tilerow={y}&
  tilecol={x}
```

## Configuração no GeoServer

### 1. Habilitar Cache para a Layer
1. Acesse: `http://localhost:8080/geoserver/web`
2. Vá em: **Tile Caching > Tile Layers**
3. Encontre: `geo_data_base:alerts`
4. Configure:
   - ✅ Enable tile caching
   - Gridsets: EPSG:4326, EPSG:900913 (Web Mercator)
   - Image formats: image/png, image/jpeg
   - Metatiling: 4x4 (recomendado)

### 2. Configurar Parâmetros de Cache
- **Expire cache**: 0 (nunca expira)
- **Expire clients**: 3600 (1 hora)
- **Gutter**: 0 pixels
- **In-memory caching**: Habilitado

### 3. Filtros CQL com Cache
⚠️ **Importante**: Por padrão, o GeoWebCache NÃO suporta filtros CQL dinâmicos.

**Soluções**:
1. **Desabilitar cache para requests com CQL**: Use WMS direto
2. **Criar layers separadas**: Uma para cada filtro comum
3. **Usar Parameter Filters**: Configure filtros permitidos no GeoWebCache

## Implementação no React/Leaflet

### Opção 1: WMS com Cache (Recomendado para filtros dinâmicos)
Seu código atual já funciona, basta adicionar `tiled=true`:

```javascript
const wmsOptions = {
  layers: 'geo_data_base:alerts',
  format: 'image/png',
  transparent: true,
  version: '1.1.1',
  tiled: true,  // ← Ativa o cache quando possível
  cql_filter: cqlFilter  // Desativa cache se presente
};
```

### Opção 2: TMS (Melhor performance, sem filtros dinâmicos)
```javascript
const tmsLayer = L.tileLayer(
  '/geoserver/gwc/service/tms/1.0.0/geo_data_base:alerts@EPSG:4326@png/{z}/{x}/{y}.png',
  {
    tms: true,
    attribution: 'GeoServer GeoWebCache',
    maxZoom: 18,
    minZoom: 2
  }
);
```

### Opção 3: WMTS (Padrão OGC, excelente performance)
```javascript
const wmtsUrl = '/geoserver/gwc/service/wmts?' + 
  'layer=geo_data_base:alerts&' +
  'style=&' +
  'tilematrixset=EPSG:4326&' +
  'Service=WMTS&' +
  'Request=GetTile&' +
  'Version=1.0.0&' +
  'Format=image/png&' +
  'TileMatrix=EPSG:4326:{z}&' +
  'TileCol={x}&' +
  'TileRow={y}';

const wmtsLayer = L.tileLayer(wmtsUrl, {
  attribution: 'GeoServer WMTS',
  maxZoom: 18,
  minZoom: 2
});
```

## Estratégias Híbridas

### Combinar Cache + Filtros Dinâmicos
```javascript
// Layer base (cached) - todos os dados
const baseLayer = L.tileLayer.wms('/geoserver/gwc/service/wms', {
  layers: 'geo_data_base:alerts',
  format: 'image/png',
  transparent: true,
  tiled: true
});

// Layer filtrada (não cached) - overlay
const filteredLayer = L.tileLayer.wms('/geoserver/geo_data_base/wms', {
  layers: 'geo_data_base:alerts',
  format: 'image/png',
  transparent: true,
  cql_filter: dynamicFilter
});
```

## Comandos Úteis

### 1. Seed (Pré-gerar cache)
```bash
# Via REST API
curl -u admin:geoserver -X POST \
  "http://localhost:8080/geoserver/gwc/rest/seed/geo_data_base:alerts.json" \
  -H "Content-Type: application/json" \
  -d '{
    "seedRequest": {
      "name": "geo_data_base:alerts",
      "format": "image/png",
      "gridSetId": "EPSG:4326",
      "zoomStart": 0,
      "zoomStop": 10,
      "type": "seed",
      "threadCount": 4
    }
  }'
```

### 2. Truncate (Limpar cache)
```bash
curl -u admin:geoserver -X POST \
  "http://localhost:8080/geoserver/gwc/rest/seed/geo_data_base:alerts.json" \
  -H "Content-Type: application/json" \
  -d '{
    "seedRequest": {
      "name": "geo_data_base:alerts",
      "format": "image/png",
      "gridSetId": "EPSG:4326",
      "zoomStart": 0,
      "zoomStop": 18,
      "type": "truncate"
    }
  }'
```

### 3. Verificar Status do Cache
```bash
curl -u admin:geoserver \
  "http://localhost:8080/geoserver/gwc/rest/statistics"
```

## Monitoramento

### Verificar se Cache está Funcionando
1. Abra Network tab no navegador
2. Procure por headers na resposta:
   - `geowebcache-cache-result: HIT` ✅ (do cache)
   - `geowebcache-cache-result: MISS` ⚠️ (não cacheado)
   - `geowebcache-tile-index: [x, y, z]`

## Recomendações

### ✅ Use GeoWebCache quando:
- Visualização de dados estáticos ou pouco mutáveis
- Alto volume de requisições para mesmas áreas
- Zoom levels frequentemente acessados
- Performance é prioridade

### ❌ Não use GeoWebCache quando:
- Filtros CQL/SQL dinâmicos
- Dados mudam constantemente
- Visualização em tempo real
- Filtros por timestamp frequentes

## Performance Esperada
- **Sem cache**: 200-500ms por tile
- **Com cache (HIT)**: 5-20ms por tile
- **Ganho**: 10-100x mais rápido! 🚀
