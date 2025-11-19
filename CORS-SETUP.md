# Soluções para Problemas de CORS com GeoServer

## Problema
O erro "Access-Control-Allow-Origin header is not present" ocorre quando o GeoServer não permite requisições de origem cruzada (CORS) do frontend React.

## Soluções Implementadas

### 1. Proxy do Vite (Solução Atual)
Configuramos um proxy no `vite.config.js` que redireciona requisições `/geoserver` para `http://localhost:8080`:

```javascript
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/geoserver': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/geoserver/, '/geoserver')
      }
    }
  }
})
```

**Como usar**: As URLs no código agora usam `/geoserver` em vez de `http://localhost:8080/geoserver`

## Outras Soluções Possíveis

### 2. Configurar CORS no GeoServer
Adicione as seguintes configurações no arquivo `web.xml` do GeoServer:

```xml
<filter>
  <filter-name>CorsFilter</filter-name>
  <filter-class>org.apache.catalina.filters.CorsFilter</filter-class>
  <init-param>
    <param-name>cors.allowed.origins</param-name>
    <param-value>http://localhost:5173</param-value>
  </init-param>
  <init-param>
    <param-name>cors.allowed.methods</param-name>
    <param-value>GET,POST,HEAD,OPTIONS,PUT</param-value>
  </init-param>
  <init-param>
    <param-name>cors.allowed.headers</param-name>
    <param-value>Content-Type,X-Requested-With,Accept,Authorization,Origin</param-value>
  </init-param>
</filter>

<filter-mapping>
  <filter-name>CorsFilter</filter-name>
  <url-pattern>/*</url-pattern>
</filter-mapping>
```

### 3. Extensão do Browser (Desenvolvimento)
Para testes rápidos, você pode desabilitar CORS no navegador:
- Chrome: `--disable-web-security --user-data-dir=/tmp/chrome_dev`
- Firefox: Extensão "CORS Everywhere"

### 4. Servidor Proxy Separado
Use um servidor proxy como `http-proxy-middleware` ou nginx para produção.

## Estrutura da URL WFS
```
/geoserver/geo_data_base/ows?
  service=WFS&
  version=1.0.0&
  request=GetFeature&
  typeName=geo_data_base:alerts&
  outputFormat=application/json&
  maxFeatures=1000&
  bbox={bbox}&
  CQL_FILTER={filtro_temporal}
```

## Filtros Temporais Implementados
- `1h`: Última hora
- `6h`: Últimas 6 horas  
- `24h`: Últimas 24 horas
- `3d`: Últimos 3 dias
- `7d`: Últimos 7 dias
- `today`: Hoje (00:00 até 23:59)
- `thisweek`: Esta semana (domingo a sábado)
- `thismonth`: Este mês completo
- `thisyear`: Este ano completo
- `accidents`: Acidentes nas últimas 24h
- `jams`: Congestionamentos nas últimas 24h

## Lógica de Filtragem
- **Com filtro CQL**: Não usa BBOX, busca globalmente com filtro temporal/tipo
- **Sem filtro CQL**: Usa apenas BBOX da área visível do mapa
- **Máximo de 1000 features** por requisição

## Modos de Visualização

### 🎯 **WFS - Objetos Clicáveis** (Padrão)
- Carrega features como objetos JavaScript
- **Clicáveis**: Popups com informações detalhadas
- **Interativo**: Cada ponto pode ser selecionado
- **Performático**: Ideal para poucos pontos (< 1000)

### 🖼️ **WMS - Imagem PNG**
- Renderiza camada como imagem no servidor
- **Visual**: Melhor performance para muitos pontos
- **Não-clicável**: Apenas visualização
- **Rápido**: Ideal para grandes datasets

## Tipos de Alertas e Cores
- 🔴 **ACCIDENT** - Acidentes (vermelho)
- 🟠 **JAM** - Congestionamentos (laranja)  
- 🟢 **HAZARD** - Perigos (verde)
- 🩷 **WEATHERHAZARD** - Perigos climáticos (rosa)
- 🔵 **Outros tipos** - Padrão (azul)

## Controles da Interface
### 📍 **Controle de Modo** (Canto superior esquerdo)
- Alterna entre WFS (objetos) e WMS (imagem)
- Aplicado em tempo real

### ⏰ **Controle Temporal** (Canto superior direito)  
- Filtra dados por período temporal
- Funciona em ambos os modos (WFS/WMS)

## Testando
1. Certifique-se que o GeoServer esteja rodando em `localhost:8080`
2. Execute `npm run dev` no projeto React
3. Acesse `http://localhost:5173`
4. Abra o console do browser para ver logs das requisições WFS
