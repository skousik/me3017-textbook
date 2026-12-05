% Measure a pendulum's gain and phase by shaking it at several frequencies.
% ME 3017, Unit 8. Uses the Control System Toolbox (tf, lsim, bode).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 0.2; ell = 0.5; g = 9.81; b = 0.04;   % mass (kg), length (m), friction (N m s)
J = m * ell^2;                            % moment of inertia (kg m^2)
A = 0.05;                                 % torque amplitude (N m)
G = tf(1/J, [1, b/J, m*g*ell/J]);          % theta(s)/U(s)

wList = [0.5 1 2 3 4 4.4 5 6 8 12 20 30];  % drive frequencies (rad/s)
gainMeas = zeros(size(wList)); phaseMeas = zeros(size(wList));
for i = 1:numel(wList)
    w = wList(i);
    T = 2*pi/w;
    t = (0:min(0.01, T/60):40)';
    theta = lsim(G, A*sin(w*t), t);
    % Project the last whole periods onto sin and cos (after the transient).
    keep = t >= 40 - max(1, floor(12/T))*T;
    a = 2*mean(theta(keep) .* sin(w*t(keep)));
    q = 2*mean(theta(keep) .* cos(w*t(keep)));
    gainMeas(i) = hypot(a, q) / A;
    phaseMeas(i) = rad2deg(atan2(q, a));
end

wFine = logspace(-0.5, 1.7, 300);
[mag, ph] = bode(G, wFine);
figure;
subplot(2, 1, 1);
semilogx(wFine, 20*log10(squeeze(mag)), "Color", c.blue); hold on;
semilogx(wList, 20*log10(gainMeas), "o", "Color", c.orange, "MarkerFaceColor", c.orange);
ylabel("B/A (dB)"); legend("model", "measured", "Location", "best");
subplot(2, 1, 2);
semilogx(wFine, squeeze(ph), "Color", c.blue); hold on;
semilogx(wList, phaseMeas, "o", "Color", c.orange, "MarkerFaceColor", c.orange);
ylabel("phase (deg)"); xlabel("frequency $\omega$ (rad/s)");
