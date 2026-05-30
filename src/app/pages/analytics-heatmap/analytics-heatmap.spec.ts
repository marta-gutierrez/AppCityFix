import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AnalyticsHeatmap } from './analytics-heatmap';

describe('AnalyticsHeatmap', () => {
  let component: AnalyticsHeatmap;
  let fixture: ComponentFixture<AnalyticsHeatmap>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnalyticsHeatmap],
    }).compileComponents();

    fixture = TestBed.createComponent(AnalyticsHeatmap);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
