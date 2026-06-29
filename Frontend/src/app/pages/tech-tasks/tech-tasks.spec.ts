import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TechTasks } from './tech-tasks';

describe('TechTasks', () => {
  let component: TechTasks;
  let fixture: ComponentFixture<TechTasks>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TechTasks],
    }).compileComponents();

    fixture = TestBed.createComponent(TechTasks);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
