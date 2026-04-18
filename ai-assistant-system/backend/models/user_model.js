class UserModel {
  constructor() {
    this.collection = [];
  }

  async create(userData) {
    const user = {
      id: `user_${Date.now()}`,
      ...userData,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.collection.push(user);
    return user;
  }

  async findById(id) {
    return this.collection.find((u) => u.id === id);
  }

  async findByEmail(email) {
    return this.collection.find((u) => u.email === email);
  }

  async update(id, updates) {
    const user = this.collection.find((u) => u.id === id);
    if (!user) throw new Error("User not found");
    Object.assign(user, updates, { updatedAt: new Date() });
    return user;
  }

  async delete(id) {
    const index = this.collection.findIndex((u) => u.id === id);
    if (index === -1) throw new Error("User not found");
    return this.collection.splice(index, 1);
  }

  async findAll() {
    return this.collection;
  }

  async count() {
    return this.collection.length;
  }
}

module.exports = UserModel;
