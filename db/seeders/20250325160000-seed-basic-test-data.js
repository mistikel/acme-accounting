'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Insert test companies
    await queryInterface.bulkInsert('companies', [
      {
        name: 'Test Company A',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'Test Company B', 
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    // Insert basic test users - one for each role in each company
    await queryInterface.bulkInsert('users', [
      // Test Company A (ID: 1)
      {
        name: 'Test Accountant',
        role: 'accountant',
        companyId: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'Test Corporate Secretary',
        role: 'corporateSecretary', 
        companyId: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'Test Director',
        role: 'director',
        companyId: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      },

      // Test Company B (ID: 2)
      {
        name: 'Another Accountant',
        role: 'accountant',
        companyId: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'Another Director',
        role: 'director',
        companyId: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
  },

  async down(queryInterface, Sequelize) {
    // Remove users first (due to foreign key constraint)
    await queryInterface.bulkDelete('users', null, {});
    
    // Then remove companies
    await queryInterface.bulkDelete('companies', null, {});
  }
};