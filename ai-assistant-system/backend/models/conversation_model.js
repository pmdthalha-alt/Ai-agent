class ConversationModel {
  constructor() {
    this.collection = [];
  }

  async create(conversationData) {
    const conversation = {
      id: `conv_${Date.now()}`,
      ...conversationData,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.collection.push(conversation);
    return conversation;
  }

  async findById(id) {
    return this.collection.find((c) => c.id === id);
  }

  async findByUserId(userId) {
    return this.collection.filter((c) => c.userId === userId);
  }

  async update(id, updates) {
    const conv = this.collection.find((c) => c.id === id);
    if (!conv) throw new Error("Conversation not found");
    Object.assign(conv, updates, { updatedAt: new Date() });
    return conv;
  }

  async delete(id) {
    const index = this.collection.findIndex((c) => c.id === id);
    if (index === -1) throw new Error("Conversation not found");
    return this.collection.splice(index, 1);
  }

  async deleteByUserId(userId) {
    const initialLength = this.collection.length;
    this.collection = this.collection.filter((c) => c.userId !== userId);
    return initialLength - this.collection.length;
  }
}

module.exports = ConversationModel;
