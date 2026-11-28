using BookingApp.Data;
using BookingApp.Services;
using BookingApp.Services.Geocoding;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.Text;

namespace BookingApp
{
    public class Program
    {
        public static void Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            // Add services to the container.

            builder.Services.AddControllers();

            builder.Services.AddCors(options =>
            {
                options.AddPolicy("AllowFrontend", policy =>
                {
                    policy.WithOrigins("http://localhost:5173")
                          .AllowAnyHeader()
                          .AllowAnyMethod();
                });
            });

            // Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
            builder.Services.AddEndpointsApiExplorer();

            builder.Services.AddSwaggerGen(options =>
            {
                options.AddSecurityDefinition("Bearer", new Microsoft.OpenApi.Models.OpenApiSecurityScheme
                {
                    Name = "Authorization",
                    Type = Microsoft.OpenApi.Models.SecuritySchemeType.Http,
                    Scheme = "Bearer",
                    BearerFormat = "JWT",
                    In = Microsoft.OpenApi.Models.ParameterLocation.Header,
                    Description = "Enter 'Bearer' followed by your JWT token."
                });

                options.AddSecurityRequirement(new Microsoft.OpenApi.Models.OpenApiSecurityRequirement
            {
                {
                    new Microsoft.OpenApi.Models.OpenApiSecurityScheme
                    {
                        Reference = new Microsoft.OpenApi.Models.OpenApiReference
                        {
                            Type = Microsoft.OpenApi.Models.ReferenceType.SecurityScheme,
                            Id = "Bearer"
                        }
                    },
                    new string[] {}
                }
            });
                    });

            builder.Services.AddDbContext<ApplicationDbContext>(
            options =>
            {
                options.UseSqlServer(
                    builder.Configuration.GetConnectionString("DefaultConnection"));
            });


            builder.Services.AddAuthentication(
                JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer(options =>
                {
                    options.TokenValidationParameters = new TokenValidationParameters
                    {
                        ValidateIssuer = true,
                        ValidateAudience = true,
                        ValidateLifetime = true,
                        ValidateIssuerSigningKey = true,

                        ValidIssuer = builder.Configuration["Jwt:Issuer"],
                        ValidAudience = builder.Configuration["Jwt:Audience"],

                        IssuerSigningKey = new SymmetricSecurityKey(
                            Encoding.UTF8.GetBytes(
                                builder.Configuration["Jwt:Key"]!
                            ))
                    };
                });


            builder.Services.AddAuthorization();


            // Application services (business logic).
            // Scoped = one instance per HTTP request, the same lifetime
            // as ApplicationDbContext, which the service depends on.
            builder.Services.AddScoped<IBookingSessionService, BookingSessionService>();
            builder.Services.AddScoped<IVenueDiscoveryService, VenueDiscoveryService>();


            // Address search for venue owners (OpenStreetMap Nominatim).
            // To switch geocoding provider later, register a different
            // IGeocodingService implementation here.
            var nominatimOptions = builder.Configuration
                .GetSection(NominatimOptions.SectionName)
                .Get<NominatimOptions>() ?? new NominatimOptions();

            builder.Services.AddMemoryCache();

            // Singleton: one shared limiter so the whole app stays under
            // Nominatim's 1 request per second.
            builder.Services.AddSingleton<NominatimRateLimiter>();

            builder.Services.AddHttpClient<IGeocodingService, NominatimGeocodingService>(
                client =>
                {
                    client.BaseAddress = new Uri(nominatimOptions.BaseUrl);
                    client.Timeout = TimeSpan.FromSeconds(10);

                    // Required by the usage policy: identify the app.
                    client.DefaultRequestHeaders.UserAgent.ParseAdd(
                        nominatimOptions.UserAgent);
                });


            var app = builder.Build();


            // Configure the HTTP request pipeline.
            if (app.Environment.IsDevelopment())
            {
                app.UseSwagger();
                app.UseSwaggerUI();
            }


            app.UseHttpsRedirection();

            app.UseCors("AllowFrontend");

            app.UseAuthentication();
            app.UseAuthorization();


            app.MapControllers();

            app.Run();
        }
    }
}