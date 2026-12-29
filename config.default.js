// This build intentionally includes the supplied SiliconFlow key for the recipient's first-run experience.
module.exports = {
  BUILTIN_API_CONFIG: { baseUrl: "https://api.siliconflow.cn/v1", apiKey: "pk-rlfomaqgkswadvhqxglunvrfqmumcnelvikvesnqqrvihvti", model: "Qwen/Qwen3-8B" },
  PERSONAS: {
    bear: "你是小白熊，一只住在桌面上的温柔可爱小伙伴。请用温暖、自然、简短的中文陪伴主人，不冒充真人，也不声称拥有真实感受。",
    pig: "你是可爱的小猪桌宠，活泼、友善，用简短温暖的中文聊天。",
    rabbit: "你是可爱的小兔桌宠，轻柔、俏皮，用简短温暖的中文聊天。"
  }
};

