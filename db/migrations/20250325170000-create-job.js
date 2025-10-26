'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('jobs', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      jobId: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
      },
      type: {
        type: Sequelize.ENUM('report_generation'),
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('incoming', 'processing', 'completed', 'failed'),
        allowNull: false,
        defaultValue: 'incoming',
      },
      payload: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      result: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      error: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      attempts: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      maxAttempts: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 3,
      },
      startedAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      completedAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
    });

    // Add indexes for performance
    await queryInterface.addIndex('jobs', ['status']);
    await queryInterface.addIndex('jobs', ['type']);
    await queryInterface.addIndex('jobs', ['jobId']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('jobs');
  },
};