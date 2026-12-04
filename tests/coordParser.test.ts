import { describe, expect, it } from "vitest";
import { parseCoordinate } from "../src/core/coordParser";

const expected = { x: -123456.789, y: 123456.789, z: 12345.6 };

describe("formatos aceitos", () => {
  it("lê uma coordenada copiada do jogo, com dois espaços antes da altura", () => {
    expect(parseCoordinate("157,794.878, -308,807.261,  20,232.441")).toEqual({
      position: { x: 157794.878, y: -308807.261, z: 20232.441 },
      style: "dot",
    });
  });

  it.each([
    ["inglês", "-123,456.789, 123,456.789, 12,345.6"],
    ["português", "-123.456,789, 123.456,789, 12.345,6"],
    ["português com ponto e vírgula", "-123.456,789; 123.456,789; 12.345,6"],
    ["inglês sem espaços", "-123,456.789,123,456.789,12,345.6"],
    ["português sem espaços", "-123.456,789,123.456,789,12.345,6"],
    ["sem milhar", "-123456.789, 123456.789, 12345.6"],
    ["com parênteses", "(-123,456.789, 123,456.789, 12,345.6)"],
    ["com rótulos", "Lat: -123,456.789 Long: 123,456.789 Alt: 12,345.6"],
    ["sinal de menos tipográfico", "−123,456.789, 123,456.789, 12,345.6"],
    ["espaços e quebra de linha em volta", "  -123,456.789, 123,456.789, 12,345.6\r\n"],
  ])("%s", (_name, text) => {
    expect(parseCoordinate(text)?.position).toEqual(expected);
  });

  it("lê números pequenos quando a altura mostra o decimal", () => {
    expect(parseCoordinate("-456.789, 123.456, 345.6")).toEqual({
      position: { x: -456.789, y: 123.456, z: 345.6 },
      style: "dot",
    });
    expect(parseCoordinate("-456,789, 123,456, 345,6")).toEqual({
      position: { x: -456.789, y: 123.456, z: 345.6 },
      style: "comma",
    });
  });

  it("aceita altura negativa e zero em um dos números", () => {
    expect(parseCoordinate("0, 123,456.789, -12.3")?.position).toEqual({
      x: 0,
      y: 123456.789,
      z: -12.3,
    });
  });
});

describe("textos ambíguos", () => {
  const text = "-123,456, 234,567, 12,345";

  it("lê como milhar quando não há pista", () => {
    expect(parseCoordinate(text)).toEqual({
      position: { x: -123456, y: 234567, z: 12345 },
      style: null,
    });
  });

  it("usa o estilo já visto neste PC", () => {
    expect(parseCoordinate(text, "comma")?.position).toEqual({
      x: -123.456,
      y: 234.567,
      z: 12.345,
    });
  });

  it("ignora o estilo visto antes quando o texto é claro", () => {
    expect(parseCoordinate("-123,456.789, 123,456.789, 12,345.6", "comma")?.style).toBe("dot");
  });
});

describe("textos recusados", () => {
  it.each([
    ["vazio", ""],
    ["frase", "oi, tudo bem, amigo"],
    ["lista de inteiros", "1, 2, 3"],
    ["dois números", "123,456.789, 123,456.789"],
    ["quatro números", "1.5, 2.5, 3.5, 4.5"],
    ["texto antes", "estou em -123,456.789, 123,456.789, 12,345.6"],
    ["texto depois", "-123,456.789, 123,456.789, 12,345.6 vem cá"],
    ["duas linhas", "-123,456.789, 123,456.789, 12,345.6\n-1.5, 2.5, 3.5"],
    ["origem do mapa", "0.000, 0.000, 0.0"],
    ["valor grande demais", "9,999,999.0, 1.5, 1.5"],
    ["estilos misturados", "-123,456.789, 123.456,789, 12,345.6"],
    ["milhar mal formado", "-12,34.5, 123,456.789, 12,345.6"],
    ["endereço de internet", "192.168.0.1"],
    ["texto muito longo", "1.5, 2.5, 3.5" + " ".repeat(300)],
  ])("%s", (_name, text) => {
    expect(parseCoordinate(text)).toBeNull();
  });
});
