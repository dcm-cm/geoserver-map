import React, { useEffect, useState, useRef } from "react";
import { MapContainer, TileLayer, useMap, ImageOverlay } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const MapInitializer = () => {
  const map = useMap();

  useEffect(() => {
    if (map) {
      setTimeout(() => {
        map.invalidateSize();
        console.log("Mapa WCS redimensionado");
      }, 100);
    }
  }, [map]);

  return null;
};

// Componente de controle de filtros para WCS
const WCSFilterControl = ({ currentFilter, onFilterChange }) => {
  const map = useMap();
  
  useEffect(() => {
    if (!map) return;

    const FilterControl = L.Control.extend({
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
            <strong>Filtros WCS:</strong>
          </div>
          <select id="wcs-time-filter" style="width: 100%; padding: 4px; margin-bottom: 5px;">
            <option value="thismonth">Mês Atual</option>
            <option value="3months">Últimos 3 Meses</option>
            <option value="6months" selected>Últimos 6 Meses</option>
            <option value="thisyear">Este Ano</option>
            <option value="all">Todos os Períodos</option>
          </select>
          <button id="wcs-refresh-btn" style="width: 100%; padding: 6px; margin-top: 10px; background: #1976d2; color: white; border: none; border-radius: 3px; cursor: pointer;">
            Atualizar Cobertura
          </button>
        `;

        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.disableScrollPropagation(div);

        const select = div.querySelector('#wcs-time-filter');
        const refreshBtn = div.querySelector('#wcs-refresh-btn');
        
        select.value = currentFilter;
        
        select.addEventListener('change', (e) => {
          onFilterChange(e.target.value);
        });

        refreshBtn.addEventListener('click', () => {
          onFilterChange(currentFilter, true);
        });

        return div;
      }
    });

    const filterControl = new FilterControl({ position: 'topright' });
    filterControl.addTo(map);

    return () => {
      map.removeControl(filterControl);
    };
  }, [map, currentFilter, onFilterChange]);

  return null;
};

// Componente de informações do WCS
const WCSInfoControl = ({ coverageInfo }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    const InfoControl = L.Control.extend({
      onAdd: function(map) {
        const div = L.DomUtil.create('div', 'leaflet-control-wcs-info');
        div.id = 'wcs-info-container';
        div.style.backgroundColor = 'white';
        div.style.padding = '10px';
        div.style.borderRadius = '5px';
        div.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
        div.style.fontSize = '11px';
        div.style.maxWidth = '250px';

        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.disableScrollPropagation(div);

        return div;
      }
    });

    const infoControl = new InfoControl({ position: 'bottomright' });
    infoControl.addTo(map);

    return () => {
      map.removeControl(infoControl);
    };
  }, [map]);

  useEffect(() => {
    const container = document.getElementById('wcs-info-container');
    if (!container) return;

    let html = `
      <div style="margin-bottom: 8px; border-bottom: 2px solid #1976d2; padding-bottom: 5px;">
        <strong style="color: #1976d2;">Informações WCS</strong>
      </div>
    `;

    if (coverageInfo) {
      html += `
        <div style="margin-top: 8px;">
          <div style="margin-bottom: 5px;">
            <strong>Cobertura:</strong> ${coverageInfo.coverage || 'N/A'}
          </div>
          <div style="margin-bottom: 5px;">
            <strong>Formato:</strong> ${coverageInfo.format || 'N/A'}
          </div>
          <div style="margin-bottom: 5px;">
            <strong>CRS:</strong> ${coverageInfo.crs || 'N/A'}
          </div>
          <div style="margin-bottom: 5px;">
            <strong>Dimensões:</strong> ${coverageInfo.width}x${coverageInfo.height}
          </div>
        </div>
      `;
    } else {
      html += `
        <div style="color: #999; font-style: italic; margin-top: 8px;">
          Carregando informações...
        </div>
      `;
    }

    container.innerHTML = html;
  }, [coverageInfo]);

  return null;
};

// Componente WCS para exibir cobertura raster
const WCSCoverageLayer = ({ timeFilter, refreshTrigger }) => {
  const map = useMap();
  const [coverageUrl, setCoverageUrl] = useState(null);
  const [bounds, setBounds] = useState(null);
  const [coverageInfo, setCoverageInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  // Criar filtro temporal
  const createTimeFilter = () => {
    const now = new Date();
    let startDate = null;
    
    switch (timeFilter) {
      case 'thismonth':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case '3months':
        startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      case '6months':
        startDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
        break;
      case 'thisyear':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      case 'all':
        return null;
    }
    
    return startDate;
  };

  // Buscar cobertura WCS
  useEffect(() => {
    if (!map) return;

    const fetchCoverage = async () => {
      setLoading(true);
      try {
        const mapBounds = map.getBounds();
        const bbox = `${mapBounds.getWest()},${mapBounds.getSouth()},${mapBounds.getEast()},${mapBounds.getNorth()}`;
        
        // Calcular dimensões baseadas no zoom
        const zoom = map.getZoom();
        const width = Math.min(1024, 256 * Math.pow(2, zoom - 6));
        const height = Math.min(1024, 256 * Math.pow(2, zoom - 6));

        // Construir URL WCS GetCoverage
        const wcsParams = new URLSearchParams({
          service: 'WCS',
          version: '2.0.1',
          request: 'GetCoverage',
          coverageId: 'geo_data_base__alerts', // Note: WCS usa __ em vez de :
          format: 'image/geotiff',
          subset: `x(${mapBounds.getWest()},${mapBounds.getEast()})`,
          subset2: `y(${mapBounds.getSouth()},${mapBounds.getNorth()})`,
          outputCrs: 'http://www.opengis.net/def/crs/EPSG/0/4326',
          size: `x(${width})`,
          size2: `y(${height})`
        });

        const startDate = createTimeFilter();
        if (startDate) {
          const endDate = new Date();
          wcsParams.append('subset', `ts("${startDate.toISOString()}","${endDate.toISOString()}")`);
        }

        const url = `/geoserver/geo_data_base/wcs?${wcsParams.toString()}`;
        console.log('WCS GetCoverage URL:', url);

        // Buscar cobertura
        const response = await fetch(url);
        if (response.ok) {
          const blob = await response.blob();
          const objectUrl = URL.createObjectURL(blob);
          
          setCoverageUrl(objectUrl);
          setBounds([[mapBounds.getSouth(), mapBounds.getWest()], 
                     [mapBounds.getNorth(), mapBounds.getEast()]]);
          
          setCoverageInfo({
            coverage: 'geo_data_base:alerts',
            format: 'GeoTIFF',
            crs: 'EPSG:4326',
            width: width,
            height: height,
            bbox: bbox
          });

          console.log('WCS: Cobertura carregada com sucesso');
        } else {
          console.error('WCS: Erro ao buscar cobertura:', response.statusText);
          const text = await response.text();
          console.error('WCS: Resposta do servidor:', text);
        }
      } catch (error) {
        console.error('WCS: Erro ao processar cobertura:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCoverage();

    // Cleanup: revogar URL do objeto quando o componente for desmontado
    return () => {
      if (coverageUrl) {
        URL.revokeObjectURL(coverageUrl);
      }
    };
  }, [map, timeFilter, refreshTrigger]);

  // Adicionar handler de clique para obter valores de pixel
  useEffect(() => {
    if (!map) return;

    const handleMapClick = async (e) => {
      console.log('Clique no mapa WCS:', e.latlng);
      
      try {
        // Construir URL DescribeCoverage para obter mais informações
        const describeCoverageUrl = `/geoserver/geo_data_base/wcs?service=WCS&version=2.0.1&request=DescribeCoverage&coverageId=geo_data_base__alerts`;
        
        const response = await fetch(describeCoverageUrl);
        if (response.ok) {
          const text = await response.text();
          console.log('DescribeCoverage response:', text);
        }
      } catch (error) {
        console.error('Erro ao buscar DescribeCoverage:', error);
      }
    };

    map.on('click', handleMapClick);

    return () => {
      map.off('click', handleMapClick);
    };
  }, [map]);

  return (
    <>
      <WCSInfoControl coverageInfo={coverageInfo} />
      {coverageUrl && bounds && (
        <ImageOverlay
          url={coverageUrl}
          bounds={bounds}
          opacity={0.7}
          zIndex={1000}
        />
      )}
      {loading && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          backgroundColor: 'white',
          padding: '20px',
          borderRadius: '5px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
          zIndex: 2000
        }}>
          Carregando cobertura WCS...
        </div>
      )}
    </>
  );
};

export default function WCSView() {
  console.log("WCSView component rendering...");
  
  const [timeFilter, setTimeFilter] = useState('6months');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleFilterChange = (newFilter, forceRefresh = false) => {
    console.log("Mudando filtro WCS para:", newFilter);
    setTimeFilter(newFilter);
    if (forceRefresh) {
      setRefreshTrigger(prev => prev + 1);
    }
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
      
      {/* Controle de filtros WCS */}
      <WCSFilterControl 
        currentFilter={timeFilter} 
        onFilterChange={handleFilterChange} 
      />
      
      {/* Camada WCS */}
      <WCSCoverageLayer 
        timeFilter={timeFilter} 
        refreshTrigger={refreshTrigger}
      />
    </MapContainer>
  );
}
