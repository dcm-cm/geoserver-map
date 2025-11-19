import React from "react";
import { MapContainer, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";

export default function SimpleMapView() {
  console.log("SimpleMapView component loaded");
  
  return (
    <div style={{ 
      height: "100vh", 
      width: "100vw",
      backgroundColor: "#f0f0f0" // cor de fundo para debug
    }}>
      <h2 style={{ margin: 0, padding: "10px", backgroundColor: "#333", color: "white" }}>
        Teste do Mapa Leaflet
      </h2>
      <div style={{ height: "calc(100vh - 60px)", width: "100%" }}>
        <MapContainer
          center={[-23.55, -46.63]} // São Paulo
          zoom={10}
          style={{ 
            height: "100%", 
            width: "100%",
            border: "2px solid red" // borda para visualizar o container
          }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
        </MapContainer>
      </div>
    </div>
  );
}
