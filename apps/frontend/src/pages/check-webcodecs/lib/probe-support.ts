import { accelerations, type ProbeConfig } from "#/pages/check-webcodecs/model/probe-configs.ts";

export type ProbeResult = Record<HardwareAcceleration, boolean | string>;

const probeOne = async (config: ProbeConfig, hardwareAcceleration: HardwareAcceleration) => {
  try {
    const { supported } = await VideoDecoder.isConfigSupported({
      codec: config.codec,
      codedHeight: config.height,
      codedWidth: config.width,
      hardwareAcceleration,
    });
    return supported ?? false;
  } catch (error) {
    return error instanceof Error ? error.name : "error";
  }
};

export const probeSupport = async (config: ProbeConfig): Promise<ProbeResult> => {
  const [noPreference, preferHardware, preferSoftware] = await Promise.all(
    accelerations.map(async (acceleration) => {
      const result = await probeOne(config, acceleration);
      return result;
    }),
  );
  return {
    "no-preference": noPreference,
    "prefer-hardware": preferHardware,
    "prefer-software": preferSoftware,
  };
};
