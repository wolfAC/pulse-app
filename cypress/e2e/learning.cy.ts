describe('Learning Tracker', () => {
  beforeEach(() => {
    cy.visit('/learning');
  });

  it('should add a course by tapping a platform chip', () => {
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Course').click();
    cy.get('span').contains('Udemy').click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('React Mastery');
    cy.get('button').contains('Save Item').click();

    cy.url().should('include', '/learning');
    cy.get('button').contains('Courses').click();
    cy.contains('React Mastery').should('be.visible');
  });

  it('should add a course with a custom platform typed manually', () => {
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Course').click();
    cy.get('input[placeholder="Platform"]').type('My Custom Academy');
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('Custom Course');
    cy.get('button').contains('Save Item').click();

    cy.url().should('include', '/learning');
    cy.get('button').contains('Courses').click();
    cy.contains('Custom Course').should('be.visible');
    cy.contains('My Custom Academy').should('be.visible');
  });

  it('should add a book', () => {
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Book').click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('Clean Code');
    cy.get('input[placeholder="Author"]').type('Robert C. Martin');
    cy.get('button').contains('Save Item').click();

    cy.url().should('include', '/learning');
    cy.get('button').contains('Books').click();
    cy.contains('Clean Code').should('be.visible');
  });

  it('should add a skill practice item', () => {
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Skill Practice').click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('Guitar');
    cy.get('span').contains('Self-taught').click();
    cy.get('span').contains('Beginner').click();
    cy.get('span').contains('Daily').click();
    cy.get('button').contains('Save Item').click();

    cy.url().should('include', '/learning');
    cy.get('button').contains('Skills').click();
    cy.contains('Guitar').should('be.visible');
  });

  it('should show duplicate error when adding a duplicate course', () => {
    // First add a course
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Course').click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('Duplicate Course');
    cy.get('span').contains('Udemy').click();
    cy.get('button').contains('Save Item').click();

    // Now try adding the same one again
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Course').click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('Duplicate Course');
    cy.get('span').contains('Udemy').click();
    cy.get('button').contains('Save Item').click();

    cy.contains('A similar learning item already exists').should('be.visible');
  });

  it('should update a course to completed and verify status badge', () => {
    // Add course
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Course').click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('Complete Me');
    cy.get('button').contains('Save Item').click();

    // Edit course
    cy.contains('Complete Me').click();
    cy.get('input[placeholder="Enter status (e.g. Completed)"]').type('completed');
    cy.get('button').contains('Save Item').click();

    cy.contains('Completed').should('be.visible');
  });

  it('should delete a learning item', () => {
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Course').click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('Delete Me');
    cy.get('button').contains('Save Item').click();

    cy.contains('Delete Me').should('be.visible');
    cy.get('button').contains('Trash2').click(); // Assuming icon is there or a button with specific class
    cy.get('button').contains('Delete').click(); // AlertDialog confirm

    cy.contains('Delete Me').should('not.exist');
  });

  it('should search for a learning item by title', () => {
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Course').click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('Searchable Course');
    cy.get('button').contains('Save Item').click();

    cy.get('input[placeholder="Search learning items..."]').type('Searchable');
    cy.contains('Searchable Course').should('be.visible');

    cy.get('input[placeholder="Search learning items..."]').type(' Nonexistent');
    cy.contains('Searchable Course').should('not.exist');
  });

  it('should filter by tab (e.g. Certifications)', () => {
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Certification').click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('AWS Cloud Practitioner');
    cy.get('button').contains('Save Item').click();

    cy.get('button').contains('Certs').click();
    cy.contains('AWS Cloud Practitioner').should('be.visible');

    cy.get('button').contains('Books').click();
    cy.contains('AWS Cloud Practitioner').should('not.exist');
  });

  it('should verify stats update after adding multiple items of different types', () => {
    // Add a course
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Course').click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('C1');
    cy.get('button').contains('Save Item').click();

    // Add a book
    cy.get('button').contains('Add Item').click();
    cy.get('button').contains('Book').click();
    cy.get('input[placeholder="e.g. Advanced React Patterns"]').type('B1');
    cy.get('button').contains('Save Item').click();

    cy.get('p').contains('Total').parent().siblings().contains('2').should('be.visible');
  });
});
