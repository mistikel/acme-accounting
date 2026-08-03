'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // First, insert companies
    const companies = await queryInterface.bulkInsert('companies', [
      {
        name: 'Acme Corporation',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'Tech Solutions Ltd',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'Global Enterprises Inc',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'Innovation Partners',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        name: 'Startup Hub Co',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ], { returning: true });

    // Get company IDs for foreign key references
    // Since we're using auto-increment IDs, we'll assume they start from 1
    const companyIds = [1, 2, 3, 4, 5];

    // Insert users with different roles and scenarios
    await queryInterface.bulkInsert('users', [
      // Company 1 (Acme Corporation) - Standard setup with all roles
      {
        name: 'John Smith',
        role: 'accountant',
        companyId: companyIds[0],
        createdAt: new Date('2024-01-15'),
        updatedAt: new Date('2024-01-15'),
      },
      {
        name: 'Sarah Johnson',
        role: 'corporateSecretary',
        companyId: companyIds[0],
        createdAt: new Date('2024-01-20'),
        updatedAt: new Date('2024-01-20'),
      },
      {
        name: 'Michael Brown',
        role: 'director',
        companyId: companyIds[0],
        createdAt: new Date('2024-01-10'),
        updatedAt: new Date('2024-01-10'),
      },

      // Company 2 (Tech Solutions Ltd) - Multiple accountants (test latest selection)
      {
        name: 'Emily Davis',
        role: 'accountant',
        companyId: companyIds[1],
        createdAt: new Date('2024-02-01'),
        updatedAt: new Date('2024-02-01'),
      },
      {
        name: 'Robert Wilson',
        role: 'accountant',
        companyId: companyIds[1],
        createdAt: new Date('2024-02-15'), // More recent - should be selected
        updatedAt: new Date('2024-02-15'),
      },
      {
        name: 'Jennifer Garcia',
        role: 'corporateSecretary',
        companyId: companyIds[1],
        createdAt: new Date('2024-02-05'),
        updatedAt: new Date('2024-02-05'),
      },

      // Company 3 (Global Enterprises Inc) - Multiple corporate secretaries (test error case)
      {
        name: 'David Miller',
        role: 'accountant',
        companyId: companyIds[2],
        createdAt: new Date('2024-03-01'),
        updatedAt: new Date('2024-03-01'),
      },
      {
        name: 'Lisa Anderson',
        role: 'corporateSecretary',
        companyId: companyIds[2],
        createdAt: new Date('2024-03-05'),
        updatedAt: new Date('2024-03-05'),
      },
      {
        name: 'Mark Taylor',
        role: 'corporateSecretary',
        companyId: companyIds[2],
        createdAt: new Date('2024-03-10'),
        updatedAt: new Date('2024-03-10'),
      },

      // Company 4 (Innovation Partners) - No corporate secretary, but has director (test fallback)
      {
        name: 'Amy White',
        role: 'accountant',
        companyId: companyIds[3],
        createdAt: new Date('2024-04-01'),
        updatedAt: new Date('2024-04-01'),
      },
      {
        name: 'Christopher Lee',
        role: 'director',
        companyId: companyIds[3],
        createdAt: new Date('2024-04-05'),
        updatedAt: new Date('2024-04-05'),
      },

      // Company 5 (Startup Hub Co) - Multiple directors (test error case)
      {
        name: 'Jessica Martinez',
        role: 'accountant',
        companyId: companyIds[4],
        createdAt: new Date('2024-05-01'),
        updatedAt: new Date('2024-05-01'),
      },
      {
        name: 'Kevin Rodriguez',
        role: 'director',
        companyId: companyIds[4],
        createdAt: new Date('2024-05-05'),
        updatedAt: new Date('2024-05-05'),
      },
      {
        name: 'Michelle Thompson',
        role: 'director',
        companyId: companyIds[4],
        createdAt: new Date('2024-05-10'),
        updatedAt: new Date('2024-05-10'),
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