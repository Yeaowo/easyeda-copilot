import { CircuitAssemblyStruct, ComponentAsmSchema } from "./circuit";
import { z } from "zod";

// Recalculation formula for a specific component
export const ComponentRecalcSchema = () => z.object({
    formula: z.string()
        .describe(`重计算公式表达式示例："PARAM_xxx / 2"、"PARAM_xxx_min / 2"、"PARAM_xxx_max / 2"、"R2 / 2"、"C2 / 2"。仅允许使用 PARAM_xxx 和 R?。
重要：如果使用 R?、C? 等，它们的值会取自器件 value 中的数字。例如：
R1.value = 100kOhm -> R1 = 100
C1.value = 47uF -> C1 = 47`),
    unit: z.string().describe('计量单位，例如：kOm、uF'),
    lcsc_query_template: z.string().describe('LCSC 目录搜索查询模板，例如："resistor {value} smd 0603"、"capacitor {value} smd 0805"；value 是公式计算结果加单位')
}).describe('器件重计算参数');

export const RecalParameters = () => z.record(z.string(), z.object({
    min: (z.number().nullable()).describe('参数最小值'),
    nominal: z.number().describe('参数标称值'),
    max: (z.number().nullable()).describe('参数最大值'),
    allow_recalc: z.boolean().describe('是否允许对此参数进行重计算')
}).describe('参数范围和重计算标记')).describe('包含最小值、标称值和最大值的参数映射')

// Global parameters and constraints
export const RecalculationMetaSchema = () => z.object({
    parameters: RecalParameters().describe('重计算参数'),
    // constraints: z.array(z.string().describe('示例："PARAM_xxx_min > 2"、"PARAM_xxx_max < 2"')).describe('约束表达式'),
    ports: z.array(z.object({
        port_number: z.string().describe('端口标识，例如："EN"、"VCC"、"VOUT"'),
        description: z.string().describe('端口描述'),
        related_parameter: (z.string().nullable()).describe('关联的参数名称')
    }).describe('端口信息')).describe('带描述的电路端口')
}).describe('包含参数、约束和端口的重计算元数据');

// Updated assembly schema
export const CircuitAssemblyStructWithRecalc = () => CircuitAssemblyStruct().omit({ metadata: true }).extend({
    recalculation_meta: RecalculationMetaSchema().describe('重计算元数据'),
    components: z.array(ComponentAsmSchema().extend({
        recalc: ComponentRecalcSchema().optional().describe('可选的器件重计算设置')
    })).describe('包含重计算参数的电路器件')
}).describe('支持重计算的电路装配结构');

export const ReusedCategory = () => z.enum([
    "power-management",      // DC-DC, LDO, зарядка, секвенсоры
    "signal-conditioning",   // Усилители, фильтры, АЦП/ЦАП обвязка, сдвиг уровней
    "communication-interfaces", // UART, SPI, I2C, CAN, USB, Ethernet
    "mcu-embedded",          // Минимальные системы, загрузчики, тактирование МК
    "sensor-actuator",       // Интерфейсы датчиков, драйверы реле/соленоидов
    "motor-drives",          // H-мосты, шаговые, BLDC, серво
    "audio-video-display",   // Кодеки, УНЧ, буферы, драйверы дисплеев
    "protection-safety",     // ESD, TVS, reverse polarity, fuse, hot-swap
    "timing-clocking",       // Генераторы, PLL, распределение клоков, RTC
    "digital-logic",         // Буферы, триггеры, дешифраторы, сдвиговые регистры
    "rf-wireless",           // Антенные согласования, фильтры, модули BLE/Wi-Fi/LoRa
    "test-measurement"       // Калибровка, генераторы сигналов, пробники
]);

export const ReusedTags = () => z.enum([
    "buck-converter", "boost-converter", "buck-boost", "sepic-converter", "flyback-converter",
    "forward-converter", "linear-regulator", "ldo-regulator", "switching-regulator", "battery-charger",
    "li-ion-charger", "usb-pd-charger", "solar-mppt", "power-mux", "power-path-controller",
    "operational-amplifier", "instrumentation-amplifier", "differential-amplifier", "voltage-follower",
    "active-low-pass-filter", "active-high-pass-filter", "band-pass-filter", "notch-filter",
    "anti-aliasing-filter", "level-shifter", "bidirectional-level-shifter", "precision-rectifier",
    "transimpedance-amplifier", "log-amplifier", "peak-detector",
    "uart-interface", "spi-interface", "i2c-interface", "can-bus", "can-fd",
    "usb-2.0-host", "usb-c-power", "ethernet-phy", "rs-232-transceiver", "rs-485-transceiver",
    "modbus-rtu", "uart-to-usb", "i2s-interface", "pwm-controller", "gpio-expander",
    "ws2812-driver", "dmx512-interface", "mipi-dsi",
    "shift-register", "logic-buffer", "d-flip-flop", "multiplexer", "demultiplexer",
    "decoder-encoder", "binary-counter", "schmitt-trigger", "debounce-circuit", "programmable-logic",
    "temperature-sensor-ic", "humidity-sensor", "pressure-transducer", "imu-module",
    "light-sensor-photodiode", "proximity-sensor", "gas-sensor-mo320", "hall-effect-switch",
    "current-sense-amplifier", "voltage-divider-sensor", "piezo-driver", "relay-driver-mosfet",
    "thermocouple-conditioner", "rtd-sensor",
    "h-bridge-driver", "dc-motor-driver", "stepper-driver-bipolar", "bldc-controller",
    "servo-pwm-interface", "n-channel-mosfet-driver", "p-channel-mosfet-driver", "igbt-gate-driver",
    "half-bridge-driver", "full-bridge-inverter", "soft-start-circuit", "snubber-network",
    "current-feedback-loop", "voltage-feedback-loop",
    "ble-5-0-module", "wifi-esp-module", "lora-subghz", "gnss-gps-module",
    "nfc-antenna-circuit", "rfid-125khz", "rf-impedance-match", "pi-filter-match",
    "balun-transformer", "low-noise-amplifier-rf", "rf-power-amplifier",
    "esd-protection-diode", "tvs-diode-array", "surge-suppressor", "resettable-fuse",
    "circuit-breaker-ic", "optocoupler-isolator", "digital-isolator-chip", "galvanic-isolation",
    "creepage-spacing", "overcurrent-limiter", "short-circuit-clamp", "thermal-shutdown",
    "reverse-current-block", "fault-indicator-led",
    "clock-generator-ic", "clock-distributor", "pll-loop-filter", "jitter-attenuator",
    "rtc-module-i2c", "crystal-oscillator-circuit", "ceramic-resonator", "frequency-synthesizer",
    "class-d-audio-amp", "headphone-driver-ic", "electret-mic-amp", "delta-sigma-adc",
    "sar-adc", "audio-tone-control", "hdmi-level-shifter", "tft-lcd-driver",
    "precision-voltage-ref", "test-point-grid", "swd-debug-header", "jtag-14pin",
    "logic-analyzer-tap", "oscilloscope-probe-comp", "calibration-trim-pot", "load-pull-test",
    "battery-operated", "ultra-low-power", "automotive-aec100", "industrial-emi-harsh",
    "medical-iec60601", "consumer-electronics", "iot-device", "wearable-tech"
])

export const ReusedBlockSchema = () => z.object({
    id: z.string().uuid(),
    name: z.string().min(1),
    description: z.string(),
    category: ReusedCategory(),
    tags: z.array(ReusedTags()),
    circuit: CircuitAssemblyStructWithRecalc(),
});

export const ReusedBlockDBSchema = () => ReusedBlockSchema().extend({
    circuit: z.string(),
    validated: z.boolean(),
    vector: z.array(z.number()),
    updated_at: z.number(),
});

export type ReusedBlock = z.infer<ReturnType<typeof ReusedBlockSchema>>;
export type ReusedBlockDB = z.infer<ReturnType<typeof ReusedBlockDBSchema>>;
export type CircuitAssemblyWithRecalc = z.infer<ReturnType<typeof CircuitAssemblyStructWithRecalc>>;
