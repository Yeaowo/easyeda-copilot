import { z } from "zod";
import { LCSC_uuid } from "./lcsc";
import { ReusedCategory, ReusedTags } from "./reused";

export const PinSchema = () => z.object({
    pin_number: z.union([z.number(), z.string()]).describe('引脚编号。'),
    name: z.string().describe('引脚名称（例如 "VCC"）。'),
    signal_name: z.string().describe('该引脚连接到的信号名称（只填写名称）。分配给该引脚的信号名必须与目标输出的信号名完全一致。'),
});

export const BaseComponentSchema = () => z.object({
    designator: z.string().describe('器件位号（例如 "U1"、"R5"、"J1"、"X1"）。'),
    value: z.string().describe('最小描述：简单器件只填写标称值；芯片只填写名称。仅使用 ASCII 字符（例如 "LM358"、"10nF"、"100k"）。'),
    pins: z.array(PinSchema()).describe('引脚详情。'),
    block_name: z.string().describe('引用的功能模块。'),
    search_query: z.string().describe('器件搜索问题。例如："1k 1W smd resistor"、"LM358"、"2-pin power connector"'),
    part_uuid: LCSC_uuid().nullable().describe("如果知道 LCSC 器件的 part_uuid，必须填写该字段；否则填写 null。")
});

export const CircuitReusedBlockSchema = () => z.object({
    block_uuid: z.string(),
    parameters_to_recalc: z.array(z.object({
        name: z.string(),
        new_value: z.number()
    })).describe("将按需求重新计算的参数。"),
    ports: z.array(z.object({
        port_number: z.string().or(z.number()).describe("端口编号"),
        signal_name: z.string().describe("端口信号名"),
    }))
});

export const ComponentAsmSchema = () => BaseComponentSchema().extend({
    sub_part_name: z.string().optional(),
    pos: z.object({
        x: z.number().describe("X 坐标"),
        y: z.number().describe("Y 坐标"),
        center: z.object({
            x: z.number(),
            y: z.number()
        }),
        width: z.number().describe("宽度"),
        height: z.number().describe("高度"),
        rotate: z.number().optional(),
        mirror: z.boolean().optional()
    }).describe("器件在电路中的位置。"),
});

const BlockSchema = () => z.object({
    name: z.string().describe('模块唯一短名称（例如 "Preamp"）。'),
    description: z.string().describe('模块功能。'),
    next_block_names: z.array(z.string().describe("下一个模块的 `name` 必须是已存在的模块 `name`。"))
});

const MetadataSchema = () => z.object({
    project_name: z.string().describe('项目名称。'),
    description: z.string().describe('电路描述。'),
});

export const CircuitStruct = () => z.object({
    metadata: (MetadataSchema().describe('元数据')),
    blocks: (z.array(BlockSchema()).describe('模块')),
    components: (z.array(BaseComponentSchema()).describe('器件')),
    reused_blocks: (z.array(CircuitReusedBlockSchema()).describe('复用模块'))
});

export const CircuitBlocksStruct = () => z.object({
    metadata: (MetadataSchema().describe('元数据')),
    blocks: (z.array(BlockSchema()).describe('模块')),
});

export const CircuitWithoutBlocksStruct = () => z.object({
    metadata: MetadataSchema().describe('元数据'),
    components: z.array(BaseComponentSchema()).describe('器件'),
});

const ElkPoint = () => z.object({
    x: z.number(),
    y: z.number()
})

export const CircuitAssemblyStruct = () => z.object({
    metadata: MetadataSchema().describe('元数据'),
    components: z.array(ComponentAsmSchema()).describe('器件'),
    reused_blocks: z.array(z.object({
        id: z.string().uuid(),
        name: z.string().min(1),
        description: z.string(),
        category: ReusedCategory(),
        tags: z.array(ReusedTags()),
    })).optional(),
    edges: z.array(z.object({
        sources: z.array(z.string()),
        targets: z.array(z.string()),
        container: z.string(),
        sections: z.array(z.object({
            id: z.string(),
            startPoint: ElkPoint(),
            endPoint: ElkPoint(),
            bendPoints: z.array(ElkPoint()).optional(),
            incomingShape: z.string().optional(),
            outgoingShape: z.string().optional(),
            incomingSections: z.array(z.string()).optional(),
            outgoingSections: z.array(z.string()).optional(),
        })),
    })),
    blocks: z.array(BlockSchema()).describe('模块'),
    blocks_rect: z.array(z.object({
        name: z.string().describe('模块短名称（例如 "Preamp"）。'),
        description: z.string().describe('模块功能。'),
        x: z.number(),
        y: z.number(),
        width: z.number(),
        height: z.number(),
    })).optional(),
    assembly_options: z.object({
        centered: z.boolean().optional(),
        draw_blocks: z.boolean().optional(),
    }).optional(),
    added_net: z.array(z.object({
        designator: z.string(),
        pin_number: z.union([z.number(), z.string()]),
        net: z.string(),
    })).optional(),
    rm_net: z.array(z.object({
        designator: z.string(),
        pin_number: z.union([z.number(), z.string()]),
        net: z.string(),
    })).optional(),
    rm_components: z.array(z.string()).optional(),
    replace_components: z.array(z.string()).optional(),
});

const ExplainPinSchema = () => z.object({
    pin_number: z.union([z.number(), z.string()]).describe('引脚编号。'),
    name: z.string().describe('引脚名称（例如 "VCC"）。'),
    signal_name: z.string().describe('该引脚连接到的信号名称（只填写名称）。分配给该引脚的信号名必须与目标输出的信号名完全一致。'),
});

export const ExplainComponentSchema = () => z.object({
    designator: z.string().describe('器件位号（例如 "U1"、"R5"、"J1"、"X1"）。'),
    value: z.string().describe('最小描述：简单器件只填写标称值；芯片只填写名称。仅使用 ASCII 字符（例如 "LM358"、"10nF"、"100k"）。'),
    pins: z.array(ExplainPinSchema()).describe('引脚详情。'),
    part_uuid: LCSC_uuid().nullable().describe('唯一器件标识。'),
    pos: z.object({
        x: z.number(),
        y: z.number(),
        rotate: z.number().optional(),
        mirror: z.boolean().optional()
    }).optional(),
    footprint_name: z.string().nullish()
});

export const ExplainCircuitStruct = () => z.object({
    components: z.array(ExplainComponentSchema()).describe('器件'),
});

export const CircuitModStruct = () => z.object({
    add_components: (z.array(BaseComponentSchema().omit({ part_uuid: true }).extend({
        part_uuid: LCSC_uuid().describe("LCSC 器件的 part_uuid")
    })).describe('要添加的器件')),
    add_reused_blocks: (z.array(CircuitReusedBlockSchema()).describe('要添加的复用模块')),
    rm_components: ((z.array(z.string().describe('器件位号')).nullable().describe('要从电路中移除的器件'))),
    external_rm_connect: ((z.array(z.object({
        designator: z.string().describe('目标器件位号'),
        pin_number: z.union([z.number(), z.string()]).describe('目标器件引脚编号'),
    })).nullable())).describe('仅在需要移除或断开外部元件引脚连接时使用。记得先执行 external_rm_connect，再添加 external_connect。'),
    external_connect: ((z.array(z.object({
        designator: z.string().describe('目标器件位号'),
        pin_number: z.union([z.number(), z.string()]).describe('目标器件引脚编号'),
        signal_name: z.string().describe('信号名'),
    })).nullable())).describe('仅在需要连接到未修改且没有 signal_name 的外部元件引脚时使用。')
});

export type CircuitMod = z.infer<ReturnType<typeof CircuitModStruct>>;
export type ExplainCircuit = z.infer<ReturnType<typeof ExplainCircuitStruct>>;
export type CircuitAssembly = z.infer<ReturnType<typeof CircuitAssemblyStruct>>;
export type CircuitWithoutBlocks = z.infer<ReturnType<typeof CircuitWithoutBlocksStruct>>;
export type Circuit = z.infer<ReturnType<typeof CircuitStruct>>;
export type CircuitComponent = z.infer<ReturnType<typeof BaseComponentSchema>>;
export type Pin = z.infer<ReturnType<typeof PinSchema>>;
export type CircuitBlocks = z.infer<ReturnType<typeof CircuitBlocksStruct>>;
