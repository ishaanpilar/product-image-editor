import exifr from "exifr";
import { ExifInfo } from "../types";

// Resolve the EXIF LightSource enum to a friendly label.
const LIGHT_SOURCE: Record<number, string> = {
  0: "Unknown",
  1: "Daylight",
  2: "Fluorescent",
  3: "Tungsten",
  4: "Flash",
  9: "Fine weather",
  10: "Cloudy",
  11: "Shade",
  12: "Daylight fluorescent",
  13: "Day-white fluorescent",
  14: "Cool-white fluorescent",
  15: "White fluorescent",
  17: "Standard light A",
  18: "Standard light B",
  19: "Standard light C",
  20: "D55",
  21: "D65",
  22: "D75",
  23: "D50",
  24: "ISO studio tungsten",
};

const WHITE_BALANCE: Record<number, string> = {
  0: "Auto",
  1: "Manual",
};

export async function readExif(file: File): Promise<ExifInfo> {
  try {
    const data = await exifr.parse(file, {
      pick: [
        "Make",
        "Model",
        "WhiteBalance",
        "LightSource",
        "ColorTemperature",
        "ISO",
        "ISOSpeedRatings",
        "ExposureTime",
        "FNumber",
        "Flash",
      ],
      translateValues: false,
    }).catch(() => null);

    if (!data) return {};

    const iso = data.ISO ?? data.ISOSpeedRatings;
    const shutter = data.ExposureTime
      ? data.ExposureTime >= 1
        ? `${data.ExposureTime}s`
        : `1/${Math.round(1 / data.ExposureTime)}`
      : undefined;
    const aperture = data.FNumber ? `f/${data.FNumber}` : undefined;

    // Flash field: bit 0 = fired
    const flashFired =
      typeof data.Flash === "number" ? Boolean(data.Flash & 1) : undefined;

    return {
      make: data.Make,
      model: data.Model,
      whiteBalance:
        typeof data.WhiteBalance === "number"
          ? WHITE_BALANCE[data.WhiteBalance]
          : undefined,
      lightSource:
        typeof data.LightSource === "number"
          ? LIGHT_SOURCE[data.LightSource]
          : undefined,
      colorTemperatureK:
        typeof data.ColorTemperature === "number" ? data.ColorTemperature : undefined,
      iso,
      shutter,
      aperture,
      flashFired,
    };
  } catch {
    return {};
  }
}
