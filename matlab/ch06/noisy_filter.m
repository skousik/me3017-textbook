% An RC low-pass filter cleaning a noisy sensor signal.
% ME 3017, Unit 6.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

R = 10e3;          % resistance (ohm)
C = 5e-6;          % capacitance (F)
noise = 0.3;       % noise level (V)
tau = R*C;         % time constant (s)

dt = 1e-3;
t = (0:dt:4)';
clean = sin(2*pi*0.5*t) + 0.4*sin(2*pi*1.3*t + 1);
rng(7);
n = repelem(noise*(2*rand(ceil(numel(t)/4), 1) - 1), 4);
u = clean + n(1:numel(t));               % noise held for 4 ms at a time

% Exact discretization of tau*y' = u - y, holding u constant over each step.
a = exp(-dt/tau);
y = zeros(size(t));
y(1) = clean(1);
for k = 2:numel(t)
    y(k) = a*y(k - 1) + (1 - a)*u(k - 1);
end

figure; hold on;
plot(t, u, "Color", c.gray_light, "DisplayName", "noisy input");
plot(t, clean, "--", "Color", c.gold_dark, "DisplayName", "true signal");
plot(t, y, "DisplayName", "filter output");
xlabel("time $t$ (s)"); ylabel("voltage (V)"); legend("Location", "best");
fprintf("tau = RC = %.3g ms, passes changes slower than about %.3g Hz\n", 1000*tau, 1/(2*pi*tau));
