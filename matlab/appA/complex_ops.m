% Complex number operations in rectangular and polar form.
% ME 3017, Appendix A.
r1 = 1.5;  th1 = 30;     % magnitude and angle (deg) of z1
r2 = 1.2;  th2 = 60;     % magnitude and angle (deg) of z2

% MATLAB writes the imaginary unit as 1j (or 1i).
z1 = r1*exp(1j*deg2rad(th1));
z2 = r2*exp(1j*deg2rad(th2));

names = ["z1", "z2", "conj(z1)", "z1 * z2", "z1 / z2"];
values = [z1, z2, conj(z1), z1*z2, z1/z2];
for i = 1:numel(values)
    z = values(i);
    fprintf("%-9s = %+.3f %+.3fj   |z| = %.3f, angle = %+.1f deg\n", ...
        names(i), real(z), imag(z), abs(z), rad2deg(angle(z)));
end
