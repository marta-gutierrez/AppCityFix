import { Component, signal } from '@angular/core'; // Usamos una signal para el estado de carga
import { FormsModule } from '@angular/forms';
import { CommonModule, Location } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AiService } from '../../services/ai.service';
import { IncidentService } from '../../services/incident.service';

@Component({
  selector: 'app-new-incident',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './new-incident.html',
  styleUrls: ['./new-incident.css']
})
export class NewIncidentComponent {

  form: any;
  imagePreview: string | null = null;
  loadingAi = signal(false); // Signal para deshabilitar la UI mientras el LLM "piensa"

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private location: Location,
    private ai: AiService,
    private incidentService: IncidentService
  ) {
    this.form = this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(50)]],
      description: ['', [Validators.maxLength(300)]],
      category: ['', [Validators.required]],
      priority: ['', [Validators.required]], 
      image: [null, [Validators.required]]
    });
  }

  async onFileSelected(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    this.form.patchValue({ image: file });

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      this.imagePreview = base64;

      // Activamos el estado de carga para bloquear el formulario mientras el LLM procesa
      this.loadingAi.set(true);

      try {
        // Llamamos a Gemini pasando el base64 y el tipo de archivo (ej. 'image/jpeg')
        const aiAnalysis = await this.ai.analyzeIncidentImage(base64, file.type);
        console.log('Análisis de Gemini recibido:', aiAnalysis);

        // Autofrenamos y rellenamos TODO el formulario de un solo golpe
        this.form.patchValue({
          title: aiAnalysis.title,
          description: aiAnalysis.description,
          category: aiAnalysis.category,
          priority: aiAnalysis.priority
        });

      } catch (error) {
        console.error('Error en el análisis de Gemini:', error);
        alert('No se pudo auto-rellenar la información de la imagen.');
      } finally {
        this.loadingAi.set(false);
      }
    };

    reader.readAsDataURL(file);
  }

  async submit() {
    if (this.form.invalid || this.loadingAi()) {
      this.form.markAllAsTouched();
      return;
    }

    try {
      const position = await this.getCurrentLocation();
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;

      const incidentData = {
        ...this.form.value,
        latitude,
        longitude
      };

      console.log('Enviando incidencia completa:', incidentData);
      await this.incidentService.createIncident(incidentData);

      alert('Incidencia creada correctamente');
      this.router.navigate(['/history']);

    } catch (error) {
      console.error('Error al crear incidencia:', error);
      alert('Error: Asegúrate de que los permisos de ubicación estén activados.');
    }
  }

  private getCurrentLocation(): Promise<GeolocationPosition> {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true
      });
    });
  }

  goBack() {
    this.location.back();
  }

  get formValid(): boolean {
    return this.form.valid && this.form.get('image')?.value !== null && !this.loadingAi();
  }
}