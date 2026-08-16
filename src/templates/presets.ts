export interface WaveTemplate {
  id: string
  name: string
  category: '基础与时钟' | '总线协议' | '串行接口' | '存储器'
  description: string
  code: string
}

export const PRESET_TEMPLATES: WaveTemplate[] = [
  {
    id: 'clk-reset',
    name: '时钟与异步复位',
    category: '基础与时钟',
    description: '标准差分/单端时钟与低电平有效异步复位释放时序',
    code: `{
  "signal": [
    { "name": "CLK",      "wave": "p..........." },
    { "name": "RST_N",    "wave": "0..1........" },
    { "name": "ENABLE",   "wave": "0....1...0.." },
    { "name": "COUNT[3:0]","wave": "x..=..=..=..", "data": ["0", "1", "2"] }
  ]
}`,
  },
  {
    id: 'spi-mode0',
    name: 'SPI 模式 0 传输 (CPOL=0, CPHA=0)',
    category: '串行接口',
    description: 'SPI 4线全双工传输，时钟空闲为低，第一个跳变沿采样',
    code: `{
  "signal": [
    { "name": "CS_N", "wave": "10.........1" },
    { "name": "SCK",  "wave": "0.p.p.p.p.p0" },
    { "name": "MOSI", "wave": "x.======.x", "data": ["b7", "b6", "b5", "b4", "b3", "b2", "b1", "b0"] },
    { "name": "MISO", "wave": "z.======.z", "data": ["d7", "d6", "d5", "d4", "d3", "d2", "d1", "d0"] }
  ]
}`,
  },
  {
    id: 'i2c-read',
    name: 'I2C 单字节读时序',
    category: '串行接口',
    description: 'I2C 包含起始位(S)、地址+读标志、从机应答(ACK)、数据字节及停止位(P)',
    code: `{
  "signal": [
    { "name": "SCL", "wave": "1.0.1.0.1.0.1.0.1.0.1" },
    { "name": "SDA", "wave": "10.3...0.1.4...1.01.", "data": ["ADDR[6:0]+R", "ACK", "DATA[7:0]", "NACK"] }
  ],
  "head": { "text": "I2C 读传输" }
}`,
  },
  {
    id: 'axi4-write',
    name: 'AXI4-Full 写事务 (带握手)',
    category: '总线协议',
    description: '包含写地址通道(AW)和写数据通道(W)握手以及写响应(B)通道',
    code: `{
  "signal": [
    { "name": "ACLK",    "wave": "p..........." },
    { "name": "AWVALID", "wave": "01.0........" },
    { "name": "AWREADY", "wave": "0.10........" },
    { "name": "AWADDR",  "wave": "x.=.x.......", "data": ["0x8000_0000"] },
    {},
    { "name": "WVALID",  "wave": "0..1...0...." },
    { "name": "WREADY",  "wave": "0...1..0...." },
    { "name": "WDATA",   "wave": "x..===.x....", "data": ["D0", "D1", "D2"] },
    { "name": "WLAST",   "wave": "0....1.0...." },
    {},
    { "name": "BVALID",  "wave": "0......1.0.." },
    { "name": "BREADY",  "wave": "0.....1..0.." },
    { "name": "BRESP",   "wave": "x......=.x..", "data": ["OKAY"] }
  ]
}`,
  },
  {
    id: 'axi4-read',
    name: 'AXI4-Lite 读事务',
    category: '总线协议',
    description: '简化的读地址(AR)和读数据(R)双通道握手时序',
    code: `{
  "signal": [
    { "name": "ACLK",    "wave": "p......." },
    { "name": "ARVALID", "wave": "01.0...." },
    { "name": "ARREADY", "wave": "0.10...." },
    { "name": "ARADDR",  "wave": "x.=.x...", "data": ["0x1000"] },
    {},
    { "name": "RVALID",  "wave": "0..1.0.." },
    { "name": "RREADY",  "wave": "0.1..0.." },
    { "name": "RDATA",   "wave": "x..=.x..", "data": ["0xDEADBEEF"] }
  ]
}`,
  },
  {
    id: 'uart-tx',
    name: 'UART 异步串口发送 (8-N-1)',
    category: '串行接口',
    description: '1个起始位(低)、8个数据位(LSB优先)、无校验、1个停止位(高)',
    code: `{
  "signal": [
    { "name": "BAUD_CLK", "wave": "p..........." },
    { "name": "TXD",      "wave": "10========1.", "data": ["D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7"] }
  ],
  "head": { "text": "UART 8-N-1 传输帧" }
}`,
  },
]
