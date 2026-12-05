% Steady-state response of a system to a sinusoid, from G(j omega).
% ME 3017, Unit 8. Uses the Control System Toolbox (tf, lsim, freqresp, bode).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

G = tf(1, [1 1]);          % try tf(4, [1 0.8 4]) or tf([1 0], [1 1])
w = 1;                     % input frequency (rad/s)
A = 1;                     % input amplitude

Gjw = freqresp(G, w);      % G(j omega), a complex number
gain = abs(Gjw); phase = angle(Gjw);
fprintf("|G(jw)| = %.3f (%.1f dB), angle = %.1f deg\n", gain, 20*log10(gain), rad2deg(phase));

T = 2*pi/w;
t = (0:min(0.01, T/50):min(150, max(12, 2.5*T)))';
u = A*sin(w*t);
y = lsim(G, u, t);
figure; hold on;
plot(t, u, "Color", c.gray, "DisplayName", "input $u(t)$");
plot(t, y, "Color", c.blue, "DisplayName", "output $y(t)$");
plot(t, gain*A*sin(w*t + phase), "--", "Color", c.orange, "DisplayName", "predicted steady state");
xlabel("time $t$ (s)"); legend("Location", "best");

figure; bode(G); grid on;   % the Bode plot, with the input frequency marked
hold on; xline(w, "--");
