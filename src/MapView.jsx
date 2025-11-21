import React, { useEffect, useState, useRef } from "react";
import { MapContainer, TileLayer, useMap, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet-draw/dist/leaflet.draw.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "leaflet.markercluster";

const MapInitializer = () => {
  const map = useMap();

  useEffect(() => {
    if (map) {
      setTimeout(() => {
        map.invalidateSize();
        console.log("Mapa redimensionado");
      }, 100);
    }
  }, [map]);

  return null;
};

// Componente de controle de filtros temporais
const TimeFilterControl = ({ currentFilter, onFilterChange }) => {
  const map = useMap();
  
  useEffect(() => {
    if (!map) return;

    const TimeControl = L.Control.extend({
      onAdd: function(map) {
        const div = L.DomUtil.create('div', 'leaflet-control-custom');
        div.style.backgroundColor = 'white';
        div.style.padding = '10px';
        div.style.borderRadius = '5px';
        div.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
        div.style.fontSize = '12px';
        div.style.minWidth = '200px';

        div.innerHTML = `
          <div style="margin-bottom: 8px;">
            <strong>Filtros Temporais:</strong>
          </div>
          <select id="time-filter-select" style="width: 100%; padding: 4px; margin-bottom: 5px;">
            <option value="thismonth">Mês Atual</option>
            <option value="3months">Últimos 3 Meses</option>
            <option value="6months" selected>Últimos 6 Meses</option>
            <option value="thisyear">Este Ano</option>
            <option value="all">Todos os Períodos</option>
          </select>
          <div style="margin-top: 10px; margin-bottom: 8px;">
            <strong>Tipo de Alerta:</strong>
          </div>
          <select id="alert-type-filter" style="width: 100%; padding: 4px;">
            <option value="all">Todos os Tipos</option>
            <option value="ACCIDENT">Acidentes</option>
            <option value="JAM">Congestionamentos</option>
            <option value="HAZARD">Perigos</option>
            <option value="WEATHERHAZARD">Perigos Climáticos</option>
          </select>
        `;

        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.disableScrollPropagation(div);

        const timeSelect = div.querySelector('#time-filter-select');
        const typeSelect = div.querySelector('#alert-type-filter');
        
        timeSelect.value = currentFilter;
        
        timeSelect.addEventListener('change', (e) => {
          const selectedType = typeSelect.value;
          onFilterChange(e.target.value, selectedType);
        });

        typeSelect.addEventListener('change', (e) => {
          const selectedTime = timeSelect.value;
          onFilterChange(selectedTime, e.target.value);
        });

        return div;
      }
    });

    const timeControl = new TimeControl({ position: 'topright' });
    timeControl.addTo(map);

    return () => {
      map.removeControl(timeControl);
    };
  }, [map, currentFilter, onFilterChange]);

  return null;
};

// Componente de controle de legenda WMS com contagem
const WMSLegendControl = ({ timeFilter, alertTypeFilter }) => {
  const map = useMap();
  const [legendData, setLegendData] = useState(null);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);

  // Buscar estilos da legenda
  useEffect(() => {
    const fetchLegendData = async () => {
      try {
        const response = await fetch(
          '/geoserver/waze/wms?service=WMS&version=1.2.0&styles=waze_alert_types&request=GetLegendGraphic&layer=waze:geo_data_waze_alerts-gdi-redemob-go&format=application/json'
        );
        
        if (response.ok) {
          const data = await response.json();
          setLegendData(data);
          console.log('Legenda data:', data);
        }
      } catch (error) {
        console.error('Erro ao buscar legenda:', error);
      }
    };

    fetchLegendData();
  }, []);

  // Buscar contagem de features por subtype
  useEffect(() => {
    const fetchCounts = async () => {
      setLoading(true);
      try {
        // Criar filtro CQL baseado nos filtros atuais
        const now = new Date();
        let cqlFilter = null;
        
        switch (timeFilter) {
          case 'thismonth':
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
            cqlFilter = `ts >= '${startOfMonth.toISOString()}' AND ts < '${endOfMonth.toISOString()}'`;
            break;
          case '3months':
            const last3Months = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
            cqlFilter = `ts >= '${last3Months.toISOString()}'`;
            break;
          case '6months':
            const last6Months = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
            cqlFilter = `ts >= '${last6Months.toISOString()}'`;
            break;
          case 'thisyear':
            const startOfYear = new Date(now.getFullYear(), 0, 1);
            const endOfYear = new Date(now.getFullYear() + 1, 0, 1);
            cqlFilter = `ts >= '${startOfYear.toISOString()}' AND ts < '${endOfYear.toISOString()}'`;
            break;
        }

        if (alertTypeFilter && alertTypeFilter !== 'all') {
          if (cqlFilter) {
            cqlFilter += ` AND type = '${alertTypeFilter}'`;
          } else {
            cqlFilter = `type = '${alertTypeFilter}'`;
          }
        }

        // Buscar features com WFS para contar
        let wfsUrl = '/geoserver/waze/wfs?service=WFS&version=1.1.0&request=GetFeature&typeName=waze:geo_data_waze_alerts-gdi-redemob-go&outputFormat=application/json&propertyName=subtype,type';

        if (cqlFilter) {
          wfsUrl += `&CQL_FILTER=${encodeURIComponent(cqlFilter)}`;
        }

        const response = await fetch(wfsUrl);
        if (response.ok) {
          const data = await response.json();
          
          // Contar por subtype
          const countMap = {};
          data.features.forEach(feature => {
            const subtype = feature.properties.subtype || 'NO_SUBTYPE';
            countMap[subtype] = (countMap[subtype] || 0) + 1;
          });
          
          setCounts(countMap);
          console.log('Contagem por subtype:', countMap);
        }
      } catch (error) {
        console.error('Erro ao buscar contagens:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCounts();
  }, [timeFilter, alertTypeFilter]);

  useEffect(() => {
    if (!map) return;

    const LegendControl = L.Control.extend({
      onAdd: function(map) {
        const div = L.DomUtil.create('div', 'leaflet-control-legend');
        div.id = 'legend-control-container';
        div.style.backgroundColor = 'white';
        div.style.padding = '10px';
        div.style.borderRadius = '5px';
        div.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
        div.style.fontSize = '11px';
        div.style.maxWidth = '280px';
        div.style.maxHeight = '400px';
        div.style.overflowY = 'auto';

        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.disableScrollPropagation(div);

        return div;
      }
    });

    const legendControl = new LegendControl({ position: 'bottomright' });
    legendControl.addTo(map);

    return () => {
      map.removeControl(legendControl);
    };
  }, [map]);

  // Atualizar conteúdo da legenda quando os dados mudarem
  useEffect(() => {
    const container = document.getElementById('legend-control-container');
    if (!container) return;

    if (loading) {
      container.innerHTML = `
        <div style="margin-bottom: 8px;">
          <strong>Legenda:</strong>
        </div>
        <div style="color: #999; font-style: italic;">
          Carregando...
        </div>
      `;
      return;
    }

    // Mapeamento de cores por subtype (baseado no SLD fornecido)
    const colorMap = {
      'ACCIDENT_MAJOR': '#edda4d',
      'ACCIDENT_MINOR': '#2ce5a7',
      'HAZARD_ON_ROAD': '#e87c51',
      'HAZARD_ON_ROAD_CAR_STOPPED': '#bb79da',
      'HAZARD_ON_ROAD_CONSTRUCTION': '#a4d869',
      'HAZARD_ON_ROAD_ICE': '#b3d263',
      'HAZARD_ON_ROAD_LANE_CLOSED': '#dc4cb3',
      'HAZARD_ON_ROAD_OBJECT': '#5ca0dc',
      'HAZARD_ON_ROAD_OIL': '#cd74a2',
      'HAZARD_ON_ROAD_POT_HOLE': '#6cd388',
      'HAZARD_ON_ROAD_ROAD_KILL': '#75ce48',
      'HAZARD_ON_ROAD_TRAFFIC_LIGHT_FAULT': '#8f6fe8',
      'HAZARD_ON_SHOULDER': '#eb45dd',
      'HAZARD_ON_SHOULDER_ANIMALS': '#dcac7f',
      'HAZARD_ON_SHOULDER_CAR_STOPPED': '#c1ca61',
      'HAZARD_ON_SHOULDER_MISSING_SIGN': '#da3144',
      'HAZARD_WEATHER': '#2540ef',
      'HAZARD_WEATHER_FLOOD': '#e2c483',
      'HAZARD_WEATHER_FOG': '#7dd1d7',
      'HAZARD_WEATHER_HAIL': '#259cc8',
      'HAZARD_WEATHER_HEAVY_RAIN': '#4edfcc',
      'HAZARD_WEATHER_HEAVY_SNOW': '#d15b50',
      'JAM_HEAVY_TRAFFIC': '#4ad553',
      'JAM_MODERATE_TRAFFIC': '#34d41b',
      'JAM_STAND_STILL_TRAFFIC': '#c57dce',
      'NO_SUBTYPE': '#6d93df',
      'ROAD_CLOSED_CONSTRUCTION': '#1b0ece',
      'ROAD_CLOSED_EVENT': '#46ee94',
      'ROAD_CLOSED_HAZARD': '#9e52ef'
    };

    const totalCount = Object.values(counts).reduce((a, b) => a + b, 0);

    let html = `
      <div style="margin-bottom: 8px; border-bottom: 2px solid #1976d2; padding-bottom: 5px;">
        <strong style="color: #1976d2;">Legenda de Alertas</strong>
        <div style="font-size: 10px; color: #666; margin-top: 3px;">
          Total: ${totalCount} alertas
        </div>
      </div>
      <div style="margin-top: 8px;">
    `;

    // Ordenar por contagem (maior para menor)
    const sortedEntries = Object.entries(counts).sort((a, b) => b[1] - a[1]);

    if (sortedEntries.length === 0) {
      html += '<div style="color: #999; font-style: italic;">Nenhum alerta encontrado</div>';
    } else {
      sortedEntries.forEach(([subtype, count]) => {
        const color = colorMap[subtype] || '#c90e49';
        const label = subtype.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase());
        
        html += `
          <div style="display: flex; align-items: center; margin-bottom: 6px; padding: 3px; background: ${count > 0 ? '#f9f9f9' : 'transparent'}; border-radius: 3px;">
            <div style="
              width: 16px; 
              height: 16px; 
              background-color: ${color}; 
              border: 1px solid #232323;
              border-radius: ${subtype.includes('ACCIDENT') || subtype.includes('JAM_') || subtype.includes('ROAD_CLOSED') || subtype.includes('HAZARD_ON_SHOULDER_CAR_STOPPED') ? '2px' : '50%'};
              margin-right: 6px;
              flex-shrink: 0;
            "></div>
            <div style="flex: 1; font-size: 10px; color: #333;">
              ${label}
            </div>
            <div style="
              font-weight: bold; 
              color: ${count > 0 ? '#1976d2' : '#999'}; 
              font-size: 11px;
              margin-left: 4px;
            ">
              ${count}
            </div>
          </div>
        `;
      });
    }

    html += '</div>';
    container.innerHTML = html;
  }, [legendData, counts, loading]);

  return null;
};

// Componente WMS para exibir camada raster do GeoServer com suporte a cliques
const WMSLayer = ({ timeFilter, alertTypeFilter }) => {
  const map = useMap();
  const wmsLayerRef = useRef(null);
  const [selectedFeature, setSelectedFeature] = useState(null);
  const [popupPosition, setPopupPosition] = useState(null);

  // Criar filtro CQL baseado em timestamp e tipo
  const createCQLFilter = () => {
    const now = new Date();
    let cqlFilter = null;
    
    switch (timeFilter) {
      case 'thismonth':
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
        cqlFilter = `ts >= '${startOfMonth.toISOString()}' AND ts < '${endOfMonth.toISOString()}'`;
        break;
      case '3months':
        const last3Months = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        cqlFilter = `ts >= '${last3Months.toISOString()}'`;
        break;
      case '6months':
        const last6Months = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
        cqlFilter = `ts >= '${last6Months.toISOString()}'`;
        break;
      case 'thisyear':
        const startOfYear = new Date(now.getFullYear(), 0, 1);
        const endOfYear = new Date(now.getFullYear() + 1, 0, 1);
        cqlFilter = `ts >= '${startOfYear.toISOString()}' AND ts < '${endOfYear.toISOString()}'`;
        break;
      case 'all':
        cqlFilter = null;
        break;
    }

    // Adicionar filtro de tipo de alerta se não for 'all'
    if (alertTypeFilter && alertTypeFilter !== 'all') {
      if (cqlFilter) {
        cqlFilter += ` AND type = '${alertTypeFilter}'`;
      } else {
        cqlFilter = `type = '${alertTypeFilter}'`;
      }
    }
    
    return cqlFilter;
  };

  useEffect(() => {
    if (!map) return;

    // Remover camada anterior se existir
    if (wmsLayerRef.current) {
      map.removeLayer(wmsLayerRef.current);
    }

    const cqlFilter = createCQLFilter();

    // Criar camada WMS
    const wmsOptions = {
      layers: 'waze:geo_data_waze_alerts-gdi-redemob-go',
      format: 'image/png',
      transparent: true,
      version: '1.1.1',
      attribution: 'GeoServer',
      tiled: true,
      maxZoom: 18,
      minZoom: 2,
      tileSize: 256,
      updateWhenIdle: true,
      updateWhenZooming: false,
      keepBuffer: 2
    };

    // Adicionar filtro CQL se existir
    if (cqlFilter) {
      wmsOptions.cql_filter = cqlFilter;
      console.log("WMS com filtro CQL:", cqlFilter);
    }

    wmsLayerRef.current = L.tileLayer.wms('/geoserver/waze/wms', wmsOptions);
    
    // Adicionar eventos de debug
    wmsLayerRef.current.on('loading', function() {
      console.log('WMS: Iniciando carregamento dos tiles...');
    });
    
    wmsLayerRef.current.on('load', function() {
      console.log('WMS: Tiles carregados com sucesso!');
    });
    
    wmsLayerRef.current.on('tileerror', function(error) {
      console.error('WMS: Erro ao carregar tile:', error);
      console.error('WMS: URL do tile que falhou:', error.tile.src);
      console.error('WMS: Coordenadas do tile:', error.coords);
      
      // Tentar acessar a URL diretamente para ver a resposta
      fetch(error.tile.src)
        .then(res => res.text())
        .then(text => {
          console.error('WMS: Resposta do servidor:', text.substring(0, 500));
        })
        .catch(err => console.error('WMS: Erro ao fetch:', err));
    });
    
    wmsLayerRef.current.addTo(map);
    
    console.log("Camada WMS criada e adicionada ao mapa");
    console.log("URL base:", '/geoserver/waze/wms');
    console.log("Opções WMS:", wmsOptions);

    const handleMapClick = async (e) => {
      const layerName = 'waze:geo_data_waze_alerts-gdi-redemob-go';
      const point = map.latLngToContainerPoint(e.latlng);
      const size = map.getSize();
      const bounds = map.getBounds();
      const bbox = bounds.toBBoxString();

      // Construir URL GetFeatureInfo
      let url = `/geoserver/waze/wms?` +
        `SERVICE=WMS&VERSION=1.1.1&REQUEST=GetFeatureInfo&` +
        `LAYERS=${layerName}&QUERY_LAYERS=${layerName}&` +
        `INFO_FORMAT=application/json&FEATURE_COUNT=50&` +
        `X=${Math.floor(point.x)}&Y=${Math.floor(point.y)}&` +
        `SRS=EPSG:4326&WIDTH=${size.x}&HEIGHT=${size.y}&` +
        `BBOX=${bbox}`;

      // Adicionar filtro CQL se existir
      if (cqlFilter) {
        url += `&CQL_FILTER=${encodeURIComponent(cqlFilter)}`;
      }

      console.log("GetFeatureInfo URL:", url);

      try {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log("GetFeatureInfo response:", data);

        if (data.features && data.features.length > 0) {
          setSelectedFeature(data.features[0]);
          setPopupPosition(e.latlng);
        } else {
          console.log("Nenhuma feature encontrada nesta posição");
        }
      } catch (error) {
        console.error("Erro ao buscar informações da feature:", error);
      }
    };

    map.on('click', handleMapClick);

    console.log("Camada WMS adicionada ao mapa com suporte a cliques");

    return () => {
      if (wmsLayerRef.current) {
        map.removeLayer(wmsLayerRef.current);
      }
      map.off('click', handleMapClick);
    };
  }, [map, timeFilter, alertTypeFilter]);

  return (
    <>
      {popupPosition && selectedFeature && (
        <Popup
          position={popupPosition}
          closeOnClick={false}
          maxWidth={500}
          onClose={() => {
            setSelectedFeature(null);
            setPopupPosition(null);
          }}
        >
          <div style={{ 
            width: '400px', 
            maxHeight: '400px', 
            overflow: 'hidden',
            fontFamily: 'Arial, sans-serif'
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.5rem',
              borderBottom: '1px solid #ddd',
              backgroundColor: '#f5f5f5'
            }}>
              <div style={{
                width: '20px',
                height: '20px',
                backgroundColor: selectedFeature.properties.type === 'ACCIDENT' ? '#ff0000' : 
                                selectedFeature.properties.type === 'HAZARD' ? '#00ff37' :
                                selectedFeature.properties.type === 'WEATHERHAZARD' ? '#f7099c' :
                                selectedFeature.properties.type === 'JAM' ? '#ff8800' : '#3388ff',
                borderRadius: '50%'
              }}></div>
              <div>
                <strong style={{ color: '#1976d2' }}>
                  {selectedFeature.properties.type || 'Alert'}
                </strong>
              </div>
            </div>
            
            <div style={{
              padding: '1rem',
              maxHeight: '300px',
              overflowY: 'auto'
            }}>
              {Object.entries(selectedFeature.properties || {}).map(([key, value]) => {
                // Filtrar campos que não começam com 'dt' ou 'id' e que têm valor
                if (!key.toLowerCase().includes('dt') && 
                    !key.toLowerCase().includes('id') && 
                    value !== null && 
                    value !== undefined && 
                    value !== '') {
                  return (
                    <div
                      key={key}
                      style={{
                        width: '100%',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '0.5rem',
                        padding: '0.25rem 0'
                      }}
                    >
                      <span style={{
                        fontWeight: 'bold',
                        color: '#1976d2'
                      }}>
                        {key.replace(/_/g, ' ')}:
                      </span>
                      <span style={{
                        fontWeight: 'bold',
                        color: '#666',
                        textAlign: 'right',
                        maxWidth: '200px',
                        wordBreak: 'break-word'
                      }}>
                        {typeof value === 'number' && !value.toString().startsWith('0')
                          ? value.toFixed(2)
                          : typeof value === 'string' && value.length > 50 
                          ? `${value.substring(0, 50)}...` 
                          : value}
                      </span>
                    </div>
                  );
                }
                return null;
              })}
            </div>
          </div>
        </Popup>
      )}
    </>
  );
};

export default function MapView() {
  console.log("MapView component rendering...");
  
  const [timeFilter, setTimeFilter] = useState('thismonth');
  const [alertTypeFilter, setAlertTypeFilter] = useState('all');

  const handleTimeFilterChange = (newTimeFilter, newTypeFilter = alertTypeFilter) => {
    console.log("Mudando filtro temporal para:", newTimeFilter);
    console.log("Mudando filtro de tipo para:", newTypeFilter);
    setTimeFilter(newTimeFilter);
    setAlertTypeFilter(newTypeFilter);
  };
  
  return (
    <MapContainer
      center={[-15.7801, -47.9292]}
      zoom={6}
      style={{ 
        height: "100vh", 
        width: "100vw"
      }}
      scrollWheelZoom={true}
      zoomControl={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapInitializer />
      
      {/* Controle de filtros temporais */}
      <TimeFilterControl 
        currentFilter={timeFilter} 
        onFilterChange={handleTimeFilterChange} 
      />
      
      {/* Controle de legenda WMS com contagem */}
      <WMSLegendControl 
        timeFilter={timeFilter} 
        alertTypeFilter={alertTypeFilter} 
      />
      
      {/* Camada WMS com suporte a cliques */}
      <WMSLayer timeFilter={timeFilter} alertTypeFilter={alertTypeFilter} />
    </MapContainer>
  );
}
