class MessageModel {
  constructor() {
    this.collection = [];
  }

  async create(messageData) {
    const message = {
      id: `msg_${Date.now()}`,
      ...messageData,
      timestamp: new Date(),
    };
    this.collection.push(message);
    return message;
  }

  async findById(id) {
    return this.collection.find((m) => m.id === id);
  }

  async findByConversationId(conversationId) {
    return this.collection.filter((m) => m.conversationId === conversationId);
  }

  async update(id, updates) {
    const msg = this.collection.find((m) => m.id === id);
    if (!msg) throw new Error("Message not found");
    Object.assign(msg, updates);
    return msg;
  }

  async delete(id) {
    const index = this.collection.findIndex((m) => m.id === id);
    if (index === -1) throw new Error("Message not found");
    return this.collection.splice(index, 1);
  }

  async deleteByConversationId(conversationId) {
    const initialLength = this.collection.length;
    this.collection = this.collection.filter((m) => m.conversationId !== conversationId);
    return initialLength - this.collection.length;
  }
}

module.exports = MessageModel;
